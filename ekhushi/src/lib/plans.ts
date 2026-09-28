import { splitInclusiveGst, type Split } from "./money";

/**
 * The price list. This file is the only place an amount is allowed to come
 * from, and the browser never names one.
 *
 * HOW PRICING WORKS NOW
 *   The price follows the gift, not a tier the customer picks. Someone
 *   choosing "Mumma's birthday" is choosing ₹119; there is no cheaper version
 *   of it to select. Each occasion in `src/lib/flow.ts` names the plan it is
 *   sold at, the server reads that from the draft, and the request carries
 *   nothing but "free or paid".
 *
 *   That is deliberate: the previous model asked a person to compare four
 *   tiers before they could buy anything, which is a decision that adds no
 *   value at these amounts. Now there is one number.
 *
 * CHANGING A PRICE
 *   1. edit the amount below
 *   2. deploy — the build syncs it into the `plans` table automatically
 *   The checkout screen, the bill, the pricing page and the invoice all read
 *   from here. Moving one occasion to a different band is one line in flow.ts.
 *
 * FREE GIFTS: `amountPaise: 0`. Everything downstream already understands it —
 * no Razorpay order, the gift publishes immediately, no tax invoice (a
 * zero-rupee supply is not an invoiceable sale), and checkout swaps the pay
 * button for a publish button.
 */
export type Plan = {
  id: string;
  /** What the invoice calls it. The bill line names the gift, not this. */
  name: string;
  amountPaise: number;
  /** null means the gift never expires. See the note at the bottom. */
  daysLive: number | null;
  live: string;
  /**
   * How many gifts one person may publish on this plan **for one occasion**.
   *
   * Per occasion, not per account, because the free offer is "one Aise hi and
   * one Surprise him" rather than "one free gift". Counting per plan would
   * let the first of those spend the allowance for the second.
   */
  maxPerOccasion?: number;
  /**
   * RETIRED — no plan sets this. Password locking is built and tested
   * (src/lib/giftlock.ts) but is not part of what is sold. Setting it true on
   * a plan turns the feature back on with no other change.
   */
  allowsPassword?: boolean;
  /**
   * RETIRED — no plan sets this. The downloadable offline copy is built and
   * tested (src/lib/archive.ts); same as above, one flag brings it back.
   */
  allowsArchive?: boolean;
};

/** Every paid gift is the same product: one site, kept online for a year. */
const YEAR = 365;

export const PLANS: readonly Plan[] = [
  {
    id: "free4",
    name: "Muft",
    amountPaise: 0,
    daysLive: 4,
    live: "Live for 4 days",
    maxPerOccasion: 1,
  },
  { id: "y79", name: "Ek saal", amountPaise: 7900, daysLive: YEAR, live: "Live for 1 year" },
  { id: "y99", name: "Ek saal", amountPaise: 9900, daysLive: YEAR, live: "Live for 1 year" },
  { id: "y119", name: "Ek saal", amountPaise: 11900, daysLive: YEAR, live: "Live for 1 year" },
  { id: "y129", name: "Ek saal", amountPaise: 12900, daysLive: YEAR, live: "Live for 1 year" },
] as const;

/** The free plan's id, named once so nothing has to guess it. */
export const FREE_PLAN_ID = "free4";

export function getPlan(id: string): Plan | undefined {
  return PLANS.find((p) => p.id === id);
}

export function isFree(plan: Plan): boolean {
  return plan.amountPaise === 0;
}

export function planSplit(id: string): Split | undefined {
  const p = getPlan(id);
  return p ? splitInclusiveGst(p.amountPaise) : undefined;
}

export function neverExpires(plan: Plan): boolean {
  return plan.daysLive === null;
}

/** The cheapest thing anyone can buy — what the home page quotes as "from". */
export function cheapestPaidPaise(): number {
  return Math.min(...PLANS.filter((p) => !isFree(p)).map((p) => p.amountPaise));
}

/* ---------------------------------------------------------------------------
 * WHAT IS NOT SOLD, AND WHY THE CODE IS STILL THERE
 *
 * Password locking and the downloadable offline copy are both finished and
 * covered by tests, and neither is offered: no plan sets its flag, checkout
 * does not show them, and no page mentions them. That is a product decision,
 * not a deletion — turning either back on is one property on one plan.
 *
 * NOT BUILT, so not advertised anywhere: photo galleries (one photo per gift
 * is built; several are not), background music, printable QR cards, custom
 * domains per gift, anniversary reminders. Build the feature first, write the
 * feature line second. Advertising one you have not built is a refund
 * request, and in India a misleading-advertisement exposure as well.
 *
 * ON SELLING A "PERMANENT" LINK
 *
 * The code supports it — `daysLive: null` and the gift never expires — and
 * nothing here uses it. A one-time payment against a cost that recurs forever
 * is a losing trade on a long enough timeline, and the single point of
 * failure is not the software, it is the domain: let it lapse and every link
 * ever issued dies on the same day, and the address you told someone was a
 * gift for their mother can be bought by anyone.
 *
 * A year is a term that can actually be funded out of ₹79 to ₹129, and it
 * comes with a renewal conversation rather than a liability. If a longer term
 * is ever sold, sell it as two things: hosting for a definite period, plus a
 * copy the customer keeps (`allowsArchive`), which outlives the company.
 * ------------------------------------------------------------------------- */
