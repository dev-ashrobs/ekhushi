import { and, eq, isNotNull, lt, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { log } from "./log";
import { deletePhotosForGifts, photos } from "./photo-store";
import { purgeGift } from "./publish";

/**
 * The published policies are, read literally, a job schedule. Each function
 * below is a promise already made to a customer, so they live together and
 * every one names the page it comes from.
 */
export type JobResult = { job: string; affected: number };

/** Pricing page: "stops being reachable on the last day." */
export async function expireGifts(now = new Date()): Promise<JobResult> {
  const due = await db
    .select({ id: schema.gifts.id, slug: schema.gifts.slug })
    .from(schema.gifts)
    .where(and(eq(schema.gifts.status, "live"), isNotNull(schema.gifts.expiresAt), lt(schema.gifts.expiresAt, now)));

  for (const g of due) {
    await db.update(schema.gifts).set({ status: "expired", updatedAt: now }).where(eq(schema.gifts.id, g.id));
    // Without this the CDN keeps serving a gift past what was paid for.
    await purgeGift(g.slug);
  }
  return { job: "expireGifts", affected: due.length };
}

/** Privacy policy: "Drafts you never published are deleted after 90 days of inactivity." */
export async function deleteStaleDrafts(now = new Date()): Promise<JobResult> {
  const cutoff = new Date(now.getTime() - 90 * 86_400_000);
  const rows = await db.delete(schema.drafts).where(lt(schema.drafts.updatedAt, cutoff)).returning({ id: schema.drafts.id });
  return { job: "deleteStaleDrafts", affected: rows.length };
}

/** Privacy policy: "deleted 30 days after it ends." */
export async function purgeExpiredContent(now = new Date()): Promise<JobResult> {
  const cutoff = new Date(now.getTime() - 30 * 86_400_000);
  const rows = await db
    .update(schema.gifts)
    .set({ content: {}, updatedAt: now })
    .where(and(eq(schema.gifts.status, "expired"), lt(schema.gifts.expiresAt, cutoff)))
    .returning({ id: schema.gifts.id });

  // The words and the photograph go together. Blanking the content without
  // this would leave someone's family picture in the database with nothing
  // left pointing at it — deleted as far as the policy is concerned, and
  // still sitting there in fact.
  const photosGone = await deletePhotosForGifts(rows.map((r) => r.id));
  if (photosGone) log.info({ photosGone }, "photographs deleted with expired content");

  return { job: "purgeExpiredContent", affected: rows.length };
}

/**
 * Photographs uploaded to a gift nobody ever published.
 *
 * Someone picks a picture, gets interrupted, and never comes back. The draft
 * itself is deleted after 90 days of silence; its photo has to go on the same
 * clock, or the only part of an abandoned gift that survives is the one part
 * that shows a face.
 */
export async function sweepOrphanPhotos(now = new Date()): Promise<JobResult> {
  const cutoff = new Date(now.getTime() - 90 * 86_400_000);
  const affected = await photos.deleteOrphansOlderThan(cutoff);
  return { job: "sweepOrphanPhotos", affected };
}

/**
 * Webhooks do get missed, and a customer who paid and received nothing is the
 * worst failure this system has. Anything still unpaid after 30 minutes is
 * checked against Razorpay directly.
 */
export async function reconcileStaleOrders(now = new Date()): Promise<JobResult> {
  const cutoff = new Date(now.getTime() - 30 * 60_000);
  const stale = await db
    .select({ id: schema.orders.id, ref: schema.orders.ref, rzp: schema.orders.razorpayOrderId })
    .from(schema.orders)
    .where(and(eq(schema.orders.status, "created"), lt(schema.orders.createdAt, cutoff)));

  if (stale.length) {
    log.warn({ count: stale.length, refs: stale.map((s) => s.ref) }, "orders unpaid past 30 minutes");
  }
  // TODO(production): GET https://api.razorpay.com/v1/orders/<id>/payments for
  // each and settle any that are captured. Left as a reported count so the
  // signal exists from day one rather than after the first lost payment.
  return { job: "reconcileStaleOrders", affected: stale.length };
}

/** Rate-limit rows are spent the moment their window passes. */
export async function pruneRateLimits(now = new Date()): Promise<JobResult> {
  const cutoff = new Date(now.getTime() - 24 * 3600 * 1000);
  const rows = await db
    .delete(schema.rateLimits)
    .where(lt(schema.rateLimits.windowStart, cutoff))
    .returning({ key: schema.rateLimits.key });
  return { job: "pruneRateLimits", affected: rows.length };
}

export const JOBS = {
  expireGifts,
  deleteStaleDrafts,
  purgeExpiredContent,
  sweepOrphanPhotos,
  reconcileStaleOrders,
  pruneRateLimits,
} as const;

export type JobName = keyof typeof JOBS;

export async function runJob(name: JobName): Promise<JobResult> {
  const started = Date.now();
  const result = await JOBS[name]();
  log.info({ ...result, ms: Date.now() - started }, "job finished");
  return result;
}

export async function runAllJobs(): Promise<JobResult[]> {
  const out: JobResult[] = [];
  for (const name of Object.keys(JOBS) as JobName[]) out.push(await runJob(name));
  return out;
}

export async function countLiveGifts(): Promise<number> {
  const r = await db.execute<{ n: string }>(sql`select count(*)::text as n from gifts where status = 'live'`);
  return Number(r.rows[0]?.n ?? 0);
}
