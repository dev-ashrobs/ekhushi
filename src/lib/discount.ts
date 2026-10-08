import { and, eq, gt } from "drizzle-orm";
import { db, schema } from "@/db";
import { log } from "./log";
import { firstOrderPaise, priceFor, FIRST_ORDER_DISCOUNT_PCT } from "./plans";

export { firstOrderPaise, priceFor, FIRST_ORDER_DISCOUNT_PCT };

/**
 * Has this account still got its first-order discount?
 *
 * 10% off the first gift somebody actually pays for, once per account.
 *
 * Counted on orders that cost money. A free site has `amountPaise = 0` and
 * so does not spend the discount — which is the offer as written: a free
 * week first, then 10% off the first year they buy. It also means the year
 * bought to keep a free site alive is itself a first paid order and gets
 * the discount, which is the moment it most wants to be there.
 *
 * Signed out, nobody has paid for anything, so the checkout screen can show
 * the discounted figure before they sign in — publishing requires an
 * account and the real count is taken again there, against the account.
 */
export async function firstOrderDiscountLeft(userId: string | null | undefined): Promise<boolean> {
  if (!userId) return true;
  try {
    const paid = await db
      .select({ id: schema.orders.id })
      .from(schema.orders)
      .where(
        and(
          eq(schema.orders.userId, userId),
          eq(schema.orders.status, "paid"),
          gt(schema.orders.amountPaise, 0),
        ),
      )
      .limit(1);
    return paid.length === 0;
  } catch (e) {
    /* The checkout screen must render. Charging the full price is the safe
       way to be wrong on a read: it under-promises, and the endpoint that
       actually charges does this same check again. Quoting a discount that
       the charge then refuses is the failure worth avoiding. */
    log.error({ err: e }, "could not read the first-order discount; quoting full price");
    return false;
  }
}
