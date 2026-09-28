/**
 * Stands in for Razorpay while developing.
 *
 * Signs a payment.captured payload with RAZORPAY_WEBHOOK_SECRET and posts it
 * to the local webhook endpoint, so the whole paid-and-published path can be
 * exercised — and re-exercised, to prove the handler is idempotent — without
 * keys, a tunnel, or a card.
 *
 *   npm run webhook:replay -- <razorpay_order_id> [--event-id evt_x] [--times 3]
 */
import { createHmac } from "node:crypto";

const args = process.argv.slice(2);
const orderId = args.find((a) => !a.startsWith("--"));
const flag = (name: string, dflt: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? (args[i + 1] ?? dflt) : dflt;
};

if (!orderId) {
  process.stderr.write("usage: npm run webhook:replay -- <razorpay_order_id> [--times N]\n");
  process.exit(1);
}

const secret = process.env.RAZORPAY_WEBHOOK_SECRET || "dev_webhook_secret";
const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
const eventId = flag("event-id", `evt_dev_${Date.now().toString(36)}`);
const times = Number(flag("times", "1"));

const payload = {
  entity: "event",
  event: "payment.captured",
  created_at: Math.floor(Date.now() / 1000),
  payload: {
    payment: {
      entity: {
        id: `pay_dev_${Date.now().toString(36)}`,
        order_id: orderId,
        status: "captured",
        method: "upi",
      },
    },
  },
};

const raw = JSON.stringify(payload);
const signature = createHmac("sha256", secret).update(raw).digest("hex");

for (let i = 1; i <= times; i++) {
  const res = await fetch(`${base}/api/webhooks/razorpay`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-razorpay-signature": signature,
      // Same event id every time on purpose: delivery 2 and 3 must be no-ops.
      "x-razorpay-event-id": eventId,
    },
    body: raw,
  });
  process.stdout.write(`delivery ${i}: ${res.status} ${await res.text()}\n`);
}
