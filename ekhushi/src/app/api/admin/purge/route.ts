import { NextResponse } from "next/server";
import { purgeGift } from "@/lib/publish";
import { requestLogger } from "@/lib/log";

export const dynamic = "force-dynamic";

/**
 * Clears one gift from the cache, from inside a request — which is the only
 * place Next can do it. The takedown script calls this so a removal takes
 * effect immediately instead of within the hour.
 *
 * The only "admin" endpoint in the app, and all it can do is forget something.
 * It cannot read, change or delete anything, so the worst an attacker with the
 * secret could achieve is making the site re-render a page.
 */
export async function POST(req: Request) {
  const log = requestLogger("POST /api/admin/purge");
  const secret = process.env.CRON_SECRET;

  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 500 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) {
    log.warn("purge called without a valid secret");
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { slug } = (await req.json()) as { slug?: string };
  if (!slug) return NextResponse.json({ error: "slug required" }, { status: 400 });

  const purged = await purgeGift(slug);
  log.info({ slug, purged }, "purge requested");
  return NextResponse.json({ ok: true, purged });
}
