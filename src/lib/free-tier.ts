import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { allOccasions } from "./flow";
import { log } from "./log";

/**
 * Which of the free gifts this person has not used yet.
 *
 * The home page says "two free" out loud, so it has to be true for the
 * person reading it. A returning customer who has already used both should
 * not be promised them again — an offer that turns into an error at checkout
 * is worse than no offer, and it is the kind of thing a payment gateway's
 * review reads as misleading.
 *
 * The allowance is per occasion: one Aise hi and one Surprise him, counted
 * apart, which is the same rule the order endpoint enforces.
 */
export type FreeOffer = { relationshipId: string; occasionId: string; label: string };

/** Everything that has a free version, whether or not it is still available. */
export function freeOffers(): FreeOffer[] {
  return allOccasions()
    .filter(({ occasion }) => occasion.freePlanId)
    .map(({ relationshipId, occasion }) => ({
      relationshipId,
      occasionId: occasion.id,
      label: occasion.label,
    }));
}

/**
 * A visitor with no session has used nothing, which is the common case and
 * costs no query at all. Anyone else is checked against what they published.
 */
export async function freeOffersLeft(who: {
  userId?: string | null;
  anonId?: string | null;
}): Promise<FreeOffer[]> {
  const all = freeOffers();
  // Signed in, the allowance follows the account. Signed out it follows the
  // cookie, which is only ever a hint — publishing requires an account, and
  // the real count is taken again there against the account.
  const key = who.userId
    ? eq(schema.gifts.ownerId, who.userId)
    : who.anonId
      ? eq(schema.gifts.anonId, who.anonId)
      : null;
  if (!key) return all;

  try {
    const used = await db
      .select({ occasionId: schema.gifts.occasionId })
      .from(schema.orders)
      .innerJoin(schema.gifts, eq(schema.gifts.id, schema.orders.giftId))
      .where(and(key, eq(schema.orders.status, "paid")));

    const spent = new Set(
      used
        .filter((r) => r.occasionId)
        .map((r) => r.occasionId),
    );
    // Only a gift published on the free plan spends the allowance, but a paid
    // one for the same occasion means they have already made that gift — and
    // the offer is "your first one", so either way it is gone.
    return all.filter((o) => !spent.has(o.occasionId));
  } catch (e) {
    // The home page must render. Claiming nothing is free is the safe way to
    // be wrong: it under-promises rather than over-promises.
    log.error({ err: e }, "could not read the free allowance; hiding the offer");
    return [];
  }
}
