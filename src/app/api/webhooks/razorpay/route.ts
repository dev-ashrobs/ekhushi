import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { env } from "@/lib/env";
import { requestLogger } from "@/lib/log";
import { audit, purgeGift, settleOrder } from "@/lib/publish";
import { verifyWebhookSignature } from "@/lib/razorpay";

export const dynamic = "force-dynamic";

/**
 * The only thing allowed to publish a gift.
 *
 * Razorpay says plainly that the same event can arrive more than once and that
 * events may not arrive in order, so: verify the raw body, record the event id
 * first, act second, and make every transition monotonic. Answer quickly —
 * anything slow belongs in a job, not in this handler.
 */
export async function POST(req: Request) {
  const log = requestLogger("POST /api/webhooks/razorpay");

  // Must be the exact bytes received. Parsing first and re-serialising changes
  // key order and whitespace, and the signature stops matching.
  const raw = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  const eventId = req.headers.get("x-razorpay-event-id") ?? "";

  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    log.error("RAZORPAY_WEBHOOK_SECRET is not set; refusing every webhook");
    return NextResponse.json({ error: "webhook secret not configured" }, { status: 500 });
  }

  if (!verifyWebhookSignature(raw, signature)) {
    log.warn({ eventId }, "webhook signature rejected");
    return NextResponse.json({ error: "bad signature" }, { status: 400 });
  }

  if (!eventId) {
    return NextResponse.json({ error: "missing x-razorpay-event-id" }, { status: 400 });
  }

  let payload: {
    event?: string;
    payload?: { payment?: { entity?: { id?: string; order_id?: string } } };
  };
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "unparseable body" }, { status: 400 });
  }

  // Record first. A duplicate delivery conflicts here and stops, which is what
  // keeps one payment from producing two invoices.
  const inserted = await db
    .insert(schema.paymentEvents)
    .values({ eventId, eventType: payload.event ?? "unknown", payload })
    .onConflictDoNothing({ target: schema.paymentEvents.eventId })
    .returning({ eventId: schema.paymentEvents.eventId });

  if (inserted.length === 0) {
    log.info({ eventId }, "duplicate webhook ignored");
    return NextResponse.json({ ok: true, duplicate: true });
  }

  if (payload.event !== "payment.captured" && payload.event !== "order.paid") {
    log.debug({ eventId, event: payload.event }, "event recorded, no action");
    return NextResponse.json({ ok: true, ignored: payload.event });
  }

  const entity = payload.payload?.payment?.entity;
  const razorpayOrderId = entity?.order_id;
  if (!razorpayOrderId) {
    return NextResponse.json({ ok: true, ignored: "no order_id" });
  }

  const result = await settleOrder({ razorpayOrderId, razorpayPaymentId: entity?.id });

  if (result.outcome === "settled") {
    await purgeGift(result.slug);
    await audit({
      action: "gift.published",
      subject: result.slug,
      actor: "razorpay-webhook",
      detail: { invoiceNo: result.invoiceNo, eventId },
    });
    log.info({ eventId, slug: result.slug, invoiceNo: result.invoiceNo }, "gift published");
  } else {
    log.info({ eventId, outcome: result.outcome }, "webhook produced no change");
  }

  await db
    .insert(schema.paymentEvents)
    .values({ eventId, eventType: payload.event, payload, processedAt: new Date() })
    .onConflictDoUpdate({ target: schema.paymentEvents.eventId, set: { processedAt: new Date() } });

  return NextResponse.json({ ok: true, outcome: result.outcome });
}
