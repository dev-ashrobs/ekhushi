import { createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { env, mockSettleAllowed } from "@/lib/env";
import { apiError, forbidden, notFound } from "@/lib/errors";

export const dynamic = "force-dynamic";

/**
 * Stands in for Razorpay in mock mode, and only in mock mode.
 *
 * It does not shortcut anything: it builds a real payment.captured payload,
 * signs it with the webhook secret, and posts it to the real webhook route —
 * so what runs in development and in the tests is the same signature check,
 * the same idempotency and the same publish transaction that will run live.
 */
export async function POST(req: Request) {
  try {
    // Not reachable on a public deployment unless ALLOW_MOCK_SETTLE=1 is set
    // on purpose — otherwise this endpoint is a free-gift machine.
    if (!mockSettleAllowed()) {
      throw forbidden("Mock settlement is off. Set PAYMENTS_MODE=mock outside production, or ALLOW_MOCK_SETTLE=1.");
    }

    const { orderId } = (await req.json()) as { orderId?: string };
    if (!orderId) throw notFound("orderId required");

    const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, orderId));
    if (!order?.razorpayOrderId) throw notFound("Order not found");

    const payload = {
      entity: "event",
      event: "payment.captured",
      created_at: Math.floor(Date.now() / 1000),
      payload: {
        payment: {
          entity: { id: `pay_mock_${Date.now().toString(36)}`, order_id: order.razorpayOrderId, status: "captured" },
        },
      },
    };
    const raw = JSON.stringify(payload);
    const signature = createHmac("sha256", env.RAZORPAY_WEBHOOK_SECRET).update(raw).digest("hex");

    const res = await fetch(new URL("/api/webhooks/razorpay", req.url), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-razorpay-signature": signature,
        "x-razorpay-event-id": `evt_mock_${order.id}`,
      },
      body: raw,
    });

    return NextResponse.json({ forwarded: res.status, result: await res.json() });
  } catch (e) {
    return apiError(e);
  }
}
