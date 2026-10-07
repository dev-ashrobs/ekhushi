import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { buildGiftArchive } from "@/lib/archive";
import { currentUser } from "@/lib/auth";
import { unlockCookieName, unlockTokenValid } from "@/lib/giftlock";
import { requestLogger } from "@/lib/log";
import { getPlan } from "@/lib/plans";
import { clientIp, consume, LIMITS } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

function cookieValue(req: Request, name: string): string | undefined {
  const raw = req.headers.get("cookie");
  if (!raw) return undefined;
  for (const part of raw.split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0 && part.slice(0, eq).trim() === name) return decodeURIComponent(part.slice(eq + 1).trim());
  }
  return undefined;
}

/**
 * Hands back a self-contained copy of the gift as a zip.
 *
 * Same access rules as viewing it: if the gift is locked, you need the same
 * unlocked cookie. Offered only on plans that include it, because it is the
 * thing that makes a long promise survive the company.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const log = requestLogger("GET /api/gift/[slug]/archive");
  const { slug } = await params;

  const gate = await consume(`archive:${clientIp(req)}`, LIMITS.orderCreate.limit, LIMITS.orderCreate.windowSec);
  if (!gate.ok) {
    return new NextResponse("Too many downloads. Try again shortly.", {
      status: 429,
      headers: { "retry-after": String(gate.retryAfterSec) },
    });
  }

  const [gift] = await db
    .select()
    .from(schema.gifts)
    .where(and(eq(schema.gifts.slug, slug), eq(schema.gifts.status, "live")));

  if (!gift) return new NextResponse("Not found", { status: 404 });

  if (gift.passwordHash && !unlockTokenValid(slug, gift.passwordHash, cookieValue(req, unlockCookieName(slug)))) {
    return new NextResponse("Open the gift first.", { status: 401 });
  }

  const [order] = await db
    .select({ planId: schema.orders.planId })
    .from(schema.orders)
    .where(and(eq(schema.orders.giftId, gift.id), eq(schema.orders.status, "paid")));

  const plan = order ? getPlan(order.planId) : undefined;

  /* Two ways to be allowed a copy.
     The plan including one is the product. No plan sets that today.

     The other is a staff account asking for a gift it owns. Deliberately
     narrow: `ownerId` is the account that published it, so this is "a copy
     of my own work" and not a master key to the catalogue. A staff account
     is not shown, and cannot fetch, anybody else's gift — which matters,
     because these zips contain whatever the customer wrote inside. */
  const account = await currentUser();
  const ownsIt = account !== null && gift.ownerId !== null && gift.ownerId === account.id;
  const staffCopy = account?.isStaff === true && ownsIt;

  if (!plan?.allowsArchive && !staffCopy) {
    return new NextResponse("A downloadable copy isn't included on this plan.", { status: 403 });
  }

  const { filename, bytes } = await buildGiftArchive({
    slug: gift.slug,
    templateKey: gift.templateKey,
    content: (gift.content ?? {}) as Record<string, unknown>,
  });

  log.info({ slug, bytes: bytes.length, staffCopy }, "archive downloaded");

  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${filename}"`,
      "content-length": String(bytes.length),
      "cache-control": "private, no-store",
    },
  });
}
