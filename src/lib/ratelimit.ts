import { sql } from "drizzle-orm";
import { db } from "@/db";
import { log } from "./log";

/**
 * A counter per key per window, kept in Postgres.
 *
 * Not in memory: every request may land on a different serverless instance, so
 * an in-process counter protects nothing. Postgres is the only thing all of
 * them share, and at this volume one tiny upsert per write request is free.
 *
 * This is the difference between "someone can fill our database overnight" and
 * "someone gets a 429". It guards availability, and it is the only brake on a
 * bot creating drafts or hammering a password form.
 */
export type Verdict = { ok: true; remaining: number } | { ok: false; retryAfterSec: number };

export async function consume(key: string, limit: number, windowSec: number): Promise<Verdict> {
  try {
    const res = await db.execute<{ count: number; window_start: string }>(sql`
      insert into rate_limits (key, count, window_start)
      values (${key}, 1, now())
      on conflict (key) do update set
        count = case
          when rate_limits.window_start < now() - make_interval(secs => ${windowSec}) then 1
          else rate_limits.count + 1
        end,
        window_start = case
          when rate_limits.window_start < now() - make_interval(secs => ${windowSec}) then now()
          else rate_limits.window_start
        end
      returning count, window_start
    `);

    const row = res.rows[0];
    if (!row) return { ok: true, remaining: limit - 1 };

    const count = Number(row.count);
    if (count <= limit) return { ok: true, remaining: limit - count };

    const started = new Date(row.window_start).getTime();
    const retryAfterSec = Math.max(1, Math.ceil((started + windowSec * 1000 - Date.now()) / 1000));
    return { ok: false, retryAfterSec };
  } catch (e) {
    // Fail open. A limiter that takes the site down when the database hiccups
    // is worse than the abuse it prevents.
    log.error({ err: e, key }, "rate limiter unavailable, allowing the request");
    return { ok: true, remaining: 0 };
  }
}

/**
 * Behind Vercel/Cloudflare the client address is the FIRST entry of
 * x-forwarded-for; the socket address is the proxy's. A missing header means
 * we cannot tell people apart, so everyone shares one bucket — deliberately
 * strict rather than silently unlimited.
 */
export function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]!.trim();
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * Tunable per deployment. If real traffic starts tripping a limit you raise
 * the number in the host's environment — no code change, no redeploy of the
 * app image. Defaults are deliberately tight; loosen them from evidence.
 */
function envLimit(name: string, fallback: number): number {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? Math.floor(v) : fallback;
}

export const LIMITS = {
  /**
   * Drafts, per browser. One person writing several gifts in an evening is
   * ordinary; a hundred in an hour from one browser is not.
   */
  draftCreate: { limit: envLimit("RL_DRAFT_CREATE", 40), windowSec: 3600 },
  /**
   * Drafts, per IP address — a backstop against somebody clearing cookies in
   * a loop, and deliberately generous.
   *
   * It has to be. This was once the only bucket, at twenty an hour, and a
   * shared address is the common case rather than the exception here: most
   * customers are on Indian mobile networks, where carrier-grade NAT puts
   * thousands of people behind one public IP. Twenty an hour across a whole
   * network is a handful of customers before the rest are locked out of
   * buying anything, and the symptom they get is a refusal at the very end
   * of checkout.
   */
  draftCreateIp: { limit: envLimit("RL_DRAFT_CREATE_IP", 400), windowSec: 3600 },
  draftSave: { limit: envLimit("RL_DRAFT_SAVE", 240), windowSec: 3600 },
  orderCreate: { limit: envLimit("RL_ORDER_CREATE", 10), windowSec: 3600 },
  unlock: { limit: envLimit("RL_UNLOCK", 10), windowSec: 900 },
  // One photo per gift, and a person changing their mind a few times. Tighter
  // than the others because this is the only endpoint that stores megabytes.
  photoUpload: { limit: envLimit("RL_PHOTO_UPLOAD", 12), windowSec: 3600 },
  /**
   * Thank-you notes, per address. The gift page is public to anyone holding
   * the link and this is the one box on it that writes to the database, so
   * it gets its own bucket. Generous enough for a family passing a phone
   * round, tight enough that one person cannot bury somebody.
   *
   * There is a second, per-gift cap in the route itself: this one stops a
   * single sender, that one stops a link in a group chat.
   */
  giftNote: { limit: envLimit("RL_GIFT_NOTE", 8), windowSec: 3600 },
} as const;
