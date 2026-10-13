import { and, eq, sql } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { db, schema } from "@/db";
import { financialYear } from "./money";
import { log } from "./log";
import { expiryFor } from "./plans";

export const giftTag = (slug: string) => `gift:${slug}`;

/** Append-only. Never updated, never deleted by the app. */
export async function audit(entry: {
  action: string;
  subject: string;
  actor?: string;
  reason?: string;
  detail?: Record<string, unknown>;
}): Promise<void> {
  try {
    await db.insert(schema.auditLog).values({
      action: entry.action,
      subject: entry.subject,
      actor: entry.actor ?? "system",
      reason: entry.reason ?? null,
      detail: entry.detail ?? null,
    });
  } catch (e) {
    // Never let the record-keeping break the thing being recorded.
    log.error({ err: e, action: entry.action }, "audit write failed");
  }
}

/**
 * Purges one gift everywhere it is cached.
 *
 * revalidateTag clears the origin's own cache, which is what makes the DB read
 * happen once per gift rather than once per view. A CDN in front of this still
 * holds the rendered HTML for s-maxage, so a production deployment also calls
 * the CDN's purge API here — one function, so there is one place to add it.
 */
export async function purgeGift(slug: string): Promise<boolean> {
  try {
    revalidateTag(giftTag(slug));
  } catch {
    // revalidateTag only exists inside a request or render. A standalone
    // script (the takedown tool) has no such context, and this used to throw
    // mid-operation — leaving a gift marked down in the database but still
    // served from cache, with no audit record written. It must never throw:
    // the caller decides what to do about a purge that did not happen.
    log.debug({ slug }, "no request context; cache not purged from here");
    return false;
  }
  // TODO(production): call the CDN purge API for /g/<slug> and /g/<slug>/*.
  log.debug({ slug }, "gift cache purged");
  return true;
}

/**
 * Allocates the next invoice number for the current financial year.
 *
 * GST requires a continuous series, so this is a single atomic upsert rather
 * than a read-then-write, and it runs inside the same transaction that marks
 * the order paid — no gaps, no duplicates, even under concurrent webhooks.
 */
export async function allocateInvoiceNo(tx: typeof db, when: Date = new Date()): Promise<string> {
  const fy = financialYear(when);
  const rows = await tx.execute<{ last_number: number }>(sql`
    insert into invoice_counters (financial_year, last_number)
    values (${fy}, 1)
    on conflict (financial_year)
      do update set last_number = invoice_counters.last_number + 1
    returning last_number
  `);
  const n = Number(rows.rows[0]?.last_number ?? 1);
  return `EK/${fy}/${String(n).padStart(5, "0")}`;
}

export type SettleResult =
  | { outcome: "settled"; slug: string; invoiceNo: string }
  | { outcome: "already_paid"; slug: string }
  | { outcome: "unknown_order" };

/**
 * The only path that makes a gift live.
 *
 * Idempotent and monotonic: a second delivery of the same payment finds the
 * order already paid and changes nothing, and a late event can never move a
 * paid order backwards.
 */
export async function settleOrder(args: {
  razorpayOrderId: string;
  razorpayPaymentId?: string;
}): Promise<SettleResult> {
  return db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.razorpayOrderId, args.razorpayOrderId))
      .for("update");

    if (!order) return { outcome: "unknown_order" as const };

    const [gift] = await tx.select().from(schema.gifts).where(eq(schema.gifts.id, order.giftId));
    if (!gift) return { outcome: "unknown_order" as const };

    if (order.status === "paid") {
      return { outcome: "already_paid" as const, slug: gift.slug };
    }

    const invoiceNo = await allocateInvoiceNo(tx as unknown as typeof db);
    const now = new Date();

    const [plan] = await tx.select().from(schema.plans).where(eq(schema.plans.id, order.planId));
    if (!plan) {
      // Guessing a year here would silently give away or cut short whatever
      // was actually paid for. An order whose plan has vanished is a bug to
      // see, not to paper over.
      throw new Error(`order ${order.ref} references missing plan ${order.planId}`);
    }
    /* One function answers this, for every plan shape: a fixed festival
       deadline, a gift that never expires, or a rolling term. Computing it
       inline here is how a plan ends up meaning one thing at checkout and
       another at settlement. */
    const expiresAt = expiryFor(plan, now);

    await tx
      .update(schema.orders)
      .set({
        status: "paid",
        paidAt: now,
        invoiceNo,
        razorpayPaymentId: args.razorpayPaymentId ?? order.razorpayPaymentId,
      })
      .where(and(eq(schema.orders.id, order.id), eq(schema.orders.status, "created")));

    /* A gift being bought a second time — a free week turned into a year —
       keeps the day it first went out. Resetting it would tell the customer
       their gift was published today, which is not what happened, and would
       make the account page disagree with the link they already sent. */
    await tx
      .update(schema.gifts)
      .set({ status: "live", publishedAt: gift.publishedAt ?? now, expiresAt, updatedAt: now })
      .where(eq(schema.gifts.id, gift.id));

    return { outcome: "settled" as const, slug: gift.slug, invoiceNo };
  });
}
