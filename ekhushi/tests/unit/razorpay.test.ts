import { describe, expect, it } from "vitest";
import {
  checkoutSignature,
  verifyCheckoutSignature,
  verifyWebhookSignature,
  webhookSignature,
} from "@/lib/razorpay";

const KEY_SECRET = "key_secret_xyz";
const WEBHOOK_SECRET = "webhook_secret_abc";

describe("the two signatures are not interchangeable", () => {
  const orderId = "order_ABC123";
  const paymentId = "pay_XYZ789";

  it("verifies a checkout handler signature", () => {
    const sig = checkoutSignature(orderId, paymentId, KEY_SECRET);
    expect(verifyCheckoutSignature({ orderId, paymentId, signature: sig, keySecret: KEY_SECRET })).toBe(true);
  });

  it("rejects a checkout signature made with the webhook secret", () => {
    const wrong = checkoutSignature(orderId, paymentId, WEBHOOK_SECRET);
    expect(verifyCheckoutSignature({ orderId, paymentId, signature: wrong, keySecret: KEY_SECRET })).toBe(false);
  });

  it("rejects a swapped order and payment id", () => {
    const sig = checkoutSignature(orderId, paymentId, KEY_SECRET);
    expect(
      verifyCheckoutSignature({ orderId: paymentId, paymentId: orderId, signature: sig, keySecret: KEY_SECRET }),
    ).toBe(false);
  });
});

describe("webhook signature is over the raw body", () => {
  const body = JSON.stringify({ event: "payment.captured", payload: { a: 1, b: 2 } });

  it("accepts the exact bytes received", () => {
    const sig = webhookSignature(body, WEBHOOK_SECRET);
    expect(verifyWebhookSignature(body, sig, WEBHOOK_SECRET)).toBe(true);
  });

  // This is the failure mode worth a test: parse the body, re-serialise it,
  // and the key order or spacing changes. Verifying the re-serialised string
  // is the most common way a working integration quietly stops working.
  it("fails once the body has been parsed and re-serialised with different key order", () => {
    const sig = webhookSignature(body, WEBHOOK_SECRET);
    const reordered = JSON.stringify({ payload: { b: 2, a: 1 }, event: "payment.captured" });
    expect(reordered).not.toBe(body);
    expect(verifyWebhookSignature(reordered, sig, WEBHOOK_SECRET)).toBe(false);
  });

  it("fails on a tampered amount", () => {
    const sig = webhookSignature(body, WEBHOOK_SECRET);
    expect(verifyWebhookSignature(body.replace('"a":1', '"a":9'), sig, WEBHOOK_SECRET)).toBe(false);
  });

  it("refuses when no signature or no secret is supplied", () => {
    expect(verifyWebhookSignature(body, "", WEBHOOK_SECRET)).toBe(false);
    expect(verifyWebhookSignature(body, "abc", "")).toBe(false);
  });
});
