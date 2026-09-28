import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { env } from "@/lib/env";
import { unlockCookieName, unlockToken, verifyPassword } from "@/lib/giftlock";
import { assertSameOrigin } from "@/lib/guard";
import { requestLogger } from "@/lib/log";
import { clientIp, consume, LIMITS } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

/**
 * Checks a gift's password and, if it is right, issues the unlock cookie.
 *
 * Rate limited per gift per address: scrypt makes each guess slow, and the
 * limiter makes a long run of guesses pointless. A wrong password returns the
 * same form again rather than saying anything about the gift.
 */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const log = requestLogger("POST /api/gift/[slug]/unlock");
  const { slug } = await params;
  const back = new URL(`/g/${encodeURIComponent(slug)}`, req.url);

  assertSameOrigin(req);

  const gate = await consume(`unlock:${slug}:${clientIp(req)}`, LIMITS.unlock.limit, LIMITS.unlock.windowSec);
  if (!gate.ok) {
    log.warn({ slug }, "unlock attempts rate limited");
    return new NextResponse("Too many attempts. Wait a few minutes and try again.", {
      status: 429,
      headers: { "retry-after": String(gate.retryAfterSec), "cache-control": "no-store" },
    });
  }

  const form = await req.formData();
  const password = String(form.get("password") ?? "");

  const [gift] = await db
    .select()
    .from(schema.gifts)
    .where(and(eq(schema.gifts.slug, slug), eq(schema.gifts.status, "live")));

  // A missing gift and a wrong password answer identically: whether a link is
  // real is itself information.
  if (!gift?.passwordHash || !verifyPassword(password, gift.passwordHash)) {
    back.searchParams.set("bad", "1");
    return NextResponse.redirect(back, { status: 303, headers: { "cache-control": "no-store" } });
  }

  const res = NextResponse.redirect(back, { status: 303, headers: { "cache-control": "no-store" } });
  res.cookies.set(unlockCookieName(slug), unlockToken(slug, gift.passwordHash), {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NEXT_PUBLIC_SITE_URL.startsWith("https://"),
    path: `/g/${slug}`,
    maxAge: 60 * 60 * 24 * 30,
  });
  log.info({ slug }, "gift unlocked");
  return res;
}
