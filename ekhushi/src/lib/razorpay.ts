import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env";

/**
 * Razorpay signs two different things with two different secrets, and mixing
 * them up is the classic integration bug:
 *
 *   checkout handler -> HMAC-SHA256("<order_id>|<payment_id>") keyed with KEY_SECRET
 *   webhook          -> HMAC-SHA256(<raw request body>)        keyed with WEBHOOK_SECRET
 *
 * Only the webhook is allowed to publish a gift. The handler result moves the
 * interface along; it never writes "paid".
 */

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

export function checkoutSignature(orderId: string, paymentId: string, keySecret: string): string {
  return createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex");
}

export function verifyCheckoutSignature(args: {
  orderId: string;
  paymentId: string;
  signature: string;
  keySecret?: string;
}): boolean {
  const secret = args.keySecret ?? env.RAZORPAY_KEY_SECRET;
  if (!secret) return false;
  return safeEqual(checkoutSignature(args.orderId, args.paymentId, secret), args.signature);
}

export function webhookSignature(rawBody: string, webhookSecret: string): string {
  return createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
}

/**
 * `rawBody` must be the exact bytes received. Parsing first and re-serialising
 * changes key order and whitespace, and the signature stops matching — in a
 * Next route handler that means `await req.text()`, never `await req.json()`.
 */
export function verifyWebhookSignature(rawBody: string, signature: string, webhookSecret?: string): boolean {
  const secret = webhookSecret ?? env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  return safeEqual(webhookSignature(rawBody, secret), signature);
}

export type RazorpayOrder = { id: string; amount: number; currency: string; status: string };

/**
 * Creates the order on Razorpay. In mock mode no network call happens, so the
 * whole flow is developable and testable without keys; scripts/replay-webhook.ts
 * plays the part of Razorpay calling us back.
 */
export async function createRazorpayOrder(args: {
  amountPaise: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrder> {
  if (env.PAYMENTS_MODE === "mock") {
    return {
      id: `order_MOCK${Date.now().toString(36).toUpperCase()}`,
      amount: args.amountPaise,
      currency: "INR",
      status: "created",
    };
  }

  const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Basic ${auth}` },
    body: JSON.stringify({
      amount: args.amountPaise,
      currency: "INR",
      receipt: args.receipt,
      notes: args.notes ?? {},
    }),
  });

  if (!res.ok) {
    throw new Error(`Razorpay order creation failed (${res.status}): ${await res.text()}`);
  }
  return (await res.json()) as RazorpayOrder;
}
