import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { apiError, assertUuid, notFound } from "@/lib/errors";

export const dynamic = "force-dynamic";

/**
 * What the browser polls after checkout closes.
 *
 * The client never decides that a payment succeeded; it asks here, and this
 * only says "paid" once the webhook has said so.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    assertUuid(id, "order");
    const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, id));
    if (!order) throw notFound("Order not found");

    const [gift] = await db.select().from(schema.gifts).where(eq(schema.gifts.id, order.giftId));

    return NextResponse.json({
      orderId: order.id,
      ref: order.ref,
      status: order.status,
      amountPaise: order.amountPaise,
      basePaise: order.basePaise,
      gstPaise: order.gstPaise,
      invoiceNo: order.invoiceNo,
      paidAt: order.paidAt,
      slug: order.status === "paid" ? (gift?.slug ?? null) : null,
      expiresAt: gift?.expiresAt ?? null,
    });
  } catch (e) {
    return apiError(e);
  }
}
