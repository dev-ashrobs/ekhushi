import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { log } from "./log";
import { FREE_PLAN_ID, FREE_PLAN_IDS, getPlan } from "./plans";

/**
 * Whether this person still has their free site.
 *
 * The home page says it out loud, so it has to be true for the person
 * reading it. Someone who has already used theirs should not be promised it
 * again — an offer that turns into an error at checkout is worse than no
 * offer, and it is the kind of thing a payment gateway's review reads as
 * misleading.
 *
 * One per account, across every occasion. That is the same rule the order
 * endpoint enforces, and this file exists only so the page can say so before
 * the customer finds out at the end.
 */

/**
 * How long a free site stays up.
 *
 * Takes a plan id because this is no longer one number: Dussehra's free
 * version runs twenty days and every other design runs seven. Called with
 * nothing it answers for the ordinary plan, which is what the home page
 * means before anyone has chosen a design.
 */
export function freeDays(planId: string = FREE_PLAN_ID): number {
  return getPlan(planId)?.daysLive ?? getPlan(FREE_PLAN_ID)?.daysLive ?? 7;
}

/**
 * A visitor with no session has used nothing, which is the common case and
 * costs no query at all. Anyone else is checked against what they published.
 */
export async function freeGiftLeft(who: {
  userId?: string | null;
  anonId?: string | null;
}): Promise<boolean> {
  // Signed in, the allowance follows the account. Signed out it follows the
  // cookie, which is only ever a hint — publishing requires an account, and
  // the real count is taken again there against the account.
  const key = who.userId
    ? eq(schema.gifts.ownerId, who.userId)
    : who.anonId
      ? eq(schema.gifts.anonId, who.anonId)
      : null;
  if (!key) return true;

  try {
    const used = await db
      .select({ id: schema.orders.id })
      .from(schema.orders)
      .innerJoin(schema.gifts, eq(schema.gifts.id, schema.orders.giftId))
      /* Every free plan, not just the ordinary one. The allowance is one
         site per account across the catalogue, and Dussehra's free version
         sits on a plan of its own — counting a single id here would promise
         a free site to somebody who had already spent theirs on Dussehra. */
      .where(and(key, inArray(schema.orders.planId, [...FREE_PLAN_IDS]), eq(schema.orders.status, "paid")));
    return used.length === 0;
  } catch (e) {
    // The home page must render. Claiming nothing is free is the safe way to
    // be wrong: it under-promises rather than over-promises.
    log.error({ err: e }, "could not read the free allowance; hiding the offer");
    return false;
  }
}
