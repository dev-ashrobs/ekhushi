import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { readAnonId } from "@/lib/anon";
import { currentUser } from "@/lib/auth";
import { apiError, assertUuid, notFound } from "@/lib/errors";

export const dynamic = "force-dynamic";

/**
 * What the browser polls after checkout closes.
 *
 * The client never decides that a payment succeeded; it asks here, and this
 * only says "paid" once the webhook has said so.
 *
 * It is also the one place an order's money is readable, so it has to ask who
 * is asking. Two proofs are accepted, either on its own:
 *
 *   - the signed-in account that placed the order, or
 *   - the anonymous draft cookie the gift was built under.
 *
 * The second exists because the poll runs in the seconds after a payment, and
 * a session that expires mid-checkout must not leave somebody staring at a
 * gift they have paid for and cannot reach. The cookie is unguessable and
 * belongs to the same browser that made the order, so it proves as much here.
 *
 * A stranger gets the same 404 as a nonexistent order. Saying "forbidden"
 * would confirm the id is real, which is the half of the answer worth having
 * when you are working through guesses.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    assertUuid(id, "order");
    const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, id));
    if (!order) throw notFound("Order not found");

    const [gift] = await db.select().from(schema.gifts).where(eq(schema.gifts.id, order.giftId));

    const [account, anon] = await Promise.all([currentUser(), readAnonId()]);
    /* Both halves are written so that a null never matches a null: an order
       with no user and a gift with no anon id must not become readable by
       someone carrying neither. */
    const byAccount = order.userId !== null && account !== null && account.id === order.userId;
    const byBrowser = Boolean(anon) && gift?.anonId === anon;
    if (!byAccount && !byBrowser && account?.isAdmin !== true) throw notFound("Order not found");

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
