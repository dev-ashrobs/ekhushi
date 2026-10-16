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
  /**
   * How long the gift stays online, counted from the moment it is paid for.
   *
   * null means one of two things, and `liveUntil` is what tells them apart:
   * with `liveUntil` set the plan ends on a fixed date instead; without it
   * the gift never expires. See the note at the bottom, and `expiryFor()`.
   */
  daysLive: number | null;
  /**
   * A fixed end date, in place of a rolling term. ISO 8601 with an offset.
   *
   * A festival plan is not a length of time, it is a deadline: a Chhath
   * greeting bought a month early and one bought the night before are worth
   * the same, because both are worthless on the 17th. Counting days from
   * the payment would either cut the early buyer short or leave the late one
   * hosting an expired festival until February.
   *
   * Set this and `daysLive` is ignored — which is why `daysLive: null` on
   * its own can no longer be read as "forever" anywhere in the codebase.
   */
  liveUntil?: string;
  /**
   * Keep this plan out of "from ₹X" on the home page.
   *
   * A seasonal plan is cheap because it is short, not because it is the
   * entry price of the product. ₹29 advertised as the starting price would
   * be true for four days in November and misleading every other day of the
   * year — and in India a misleading advertisement is its own exposure, not
   * just a bad look.
   */
  seasonal?: true;
  live: string;
  /**
   * How many gifts one person may ever publish on this plan.
   *
   * Per account, across every occasion: the offer is "your first site is
   * free", not one of each. Counted per occasion it would be fourteen free
   * sites, which is a different offer and a much more expensive one.
   */
  maxPerAccount?: number;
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
    id: "free7",
    name: "Muft",
    amountPaise: 0,
    daysLive: 7,
    live: "Live for 7 days",
    maxPerAccount: 1,
  },
  /* Dussehra's free week is a fortnight and a bit instead.
     A greeting is opened on the day or not at all, and a week from the
     moment it is made can easily end before the festival does. Twenty days
     covers the run-up and the day itself whenever it is sent.

     The PAID Dussehra greeting is still a year, like everything else. */
  {
    id: "free20",
    name: "Muft",
    amountPaise: 0,
    daysLive: 20,
    live: "Live for 20 days",
    maxPerAccount: 1,
  },
  /* ---------------------------------------------------------------------
     THE IDS ARE HISTORICAL LABELS, NOT PRICES.

     `y79` was ₹79 when it was named and is now ₹88. The ids are kept
     because every order ever placed stores one, and renaming them would
     orphan that history — an old row would point at a plan that no longer
     exists. Read the price off `amountPaise`, never off the id.

     List prices as of October 2026, chosen so that 10% off lands exactly on
     the round numbers the site used to charge:

        ₹88  → ₹79      ₹110 → ₹99
        ₹132 → ₹119     ₹143 → ₹129

     See firstOrderPaise() below. -------------------------------------- */
  /* ---------------------------------------------------------------------
     THE ONE PLAN THAT IS NOT A YEAR.

     Chhath runs 13-16 November 2026 and a greeting for it is worth nothing
     on the 17th. So this sells the only thing that is actually worth
     anything: the link stays up until the festival is over, whoever buys it
     and whenever. ₹29 because that is what four days of hosting a greeting
     is worth, and because the free week it follows runs out for anyone who
     makes one more than seven days early.

     `liveUntil` is a day and a bit past the last arghya — somebody opening
     the link on the morning of the 16th should not find it gone, and the
     page's own clock says "Chhath sampann" from 10am that day anyway.

     NEXT YEAR THIS NEEDS A NEW PLAN ROW, not an edited date: orders already
     placed point at this id and must keep meaning what they meant. ------ */
  {
    id: "chhath29",
    name: "Chhath tak",
    amountPaise: 2900,
    daysLive: null,
    liveUntil: "2026-11-17T23:59:59+05:30",
    seasonal: true,
    live: "Live till Chhath ends (17 Nov)",
  },
  /* ---------------------------------------------------------------------
     THE TWO PRICES EVERYTHING IS SOLD AT, FROM 16 OCTOBER 2026.

     ₹49 for the detailed designs, ₹39 for the rest. The ids say which tier
     a plan is rather than what it costs, which is the mistake the four
     below are a monument to: `y79` has not cost ₹79 since the 12th.

     HOW THE TIERS WERE ACTUALLY ASSIGNED, so nobody has to guess later:
     Ayush set ₹49 for the designs written to a woman and ₹39 for the ones
     written to a man, with everything ungendered — the anniversaries, both
     parents, Aise hi, Dussehra — at ₹39.

     Nothing customer-facing says that. The pricing page is built by
     grouping occasions by plan (see legal.ts), so it lists the designs at
     each price and never mentions gender, and that is deliberate: the same
     page charging more for a gift to a woman, in those words, is a thing
     that gets screenshotted.

     Worth knowing if these are ever revisited: the design-complexity story
     holds for the blush four-pager and not much else. Mumma's garden and
     Papa's comic are both single-page designs of the same weight, sitting
     ₹10 apart. ------------------------------------------------------- */
  { id: "yr_detailed", name: "Ek saal", amountPaise: 4900, daysLive: YEAR, live: "Live for 1 year" },
  { id: "yr_simple", name: "Ek saal", amountPaise: 3900, daysLive: YEAR, live: "Live for 1 year" },

  /* ---------------------------------------------------------------------
     RETIRED, AND KEPT ON PURPOSE.

     No occasion is sold on these any more. They stay defined because an
     order row stores the plan it was bought on, and the archive endpoint
     and the pricing table both look a plan up by that stored id — delete
     these and every gift bought before the 16th reads as having no plan at
     all. They cost nothing to keep and they are not offered anywhere.
     ------------------------------------------------------------------ */
  { id: "y79", name: "Ek saal", amountPaise: 8800, daysLive: YEAR, live: "Live for 1 year" },
  { id: "y99", name: "Ek saal", amountPaise: 11000, daysLive: YEAR, live: "Live for 1 year" },
  { id: "y119", name: "Ek saal", amountPaise: 13200, daysLive: YEAR, live: "Live for 1 year" },
  { id: "y129", name: "Ek saal", amountPaise: 14300, daysLive: YEAR, live: "Live for 1 year" },
] as const;

/**
 * 10% off, once per account, on the first gift somebody actually pays for.
 *
 * The free site is untouched and does not spend this: a customer gets their
 * free week, and then 10% off the first year they buy.
 */
export const FIRST_ORDER_DISCOUNT_PCT = 10;

/**
 * What the first paid gift costs.
 *
 * Rounded to the whole rupee, which is the point of the list prices above —
 * ₹88 less 10% is ₹79.20 and lands on ₹79, ₹132 less 10% is ₹118.80 and
 * lands on ₹119. Nobody is ever quoted paise.
 *
 * One function, used by the checkout screen AND by the two endpoints that
 * charge. The browser never sends a price, but it does show one, and a
 * screen that quotes a different number from the one charged is the sort of
 * thing a payment gateway's review treats as misleading.
 */
export function firstOrderPaise(listPaise: number): number {
  const discounted = (listPaise * (100 - FIRST_ORDER_DISCOUNT_PCT)) / 100;
  return Math.round(discounted / 100) * 100;
}

/**
 * What to charge, given the list price and whether the discount is still
 * available. The single place that answer is worked out.
 *
 * It lives here, in a file that imports nothing, because the checkout screen
 * needs it too — and the screen is a client component. Putting it next to
 * the database lookup that decides `discountLeft` dragged drizzle and pg
 * into the browser bundle and broke the build on `Can't resolve 'fs'`.
 */
export function priceFor(listPaise: number, discountLeft: boolean): number {
  return discountLeft ? firstOrderPaise(listPaise) : listPaise;
}

/**
 * The ordinary free plan — the one almost every design uses, and the one the
 * home page means by "pehla site bilkul free".
 */
export const FREE_PLAN_ID = "free7";

/**
 * EVERY free plan, which is not the same thing.
 *
 * The allowance is one free site per account across the whole catalogue. The
 * moment there was a second free plan, anything that counted
 * `planId = FREE_PLAN_ID` started counting only half of what it was meant
 * to — and a customer could take one free7 AND one free20 and have two.
 * Anything asking "has this person used their free site" must use this list.
 */
export const FREE_PLAN_IDS: readonly string[] = PLANS.filter(isFree).map((p) => p.id);

export function isFreePlanId(id: string): boolean {
  return FREE_PLAN_IDS.includes(id);
}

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
  /* `daysLive: null` alone is not enough any more. A plan with `liveUntil`
     also has no rolling term, and reading that as "forever" would hand out
     permanent hosting for ₹29 — the one mistake in this file that cannot be
     undone afterwards, because the links are already out there. */
  return plan.daysLive === null && !plan.liveUntil;
}

/**
 * When a gift on this plan goes offline, given the moment it was paid for.
 *
 * The single place that answers the question, so a fixed-date plan cannot
 * mean one thing at checkout and another at settlement. Three cases, in
 * order: a deadline, then forever, then a rolling term.
 */
export function expiryFor(
  /* A Date as well as a string, because this is called both with a PLANS
     entry (where the date is written as ISO text) and with the row read
     back out of Postgres (where drizzle has already made it a Date). The
     two must not be allowed to disagree. */
  plan: { daysLive: number | null; liveUntil?: string | Date | null },
  from: Date,
): Date | null {
  if (plan.liveUntil) {
    const at =
      plan.liveUntil instanceof Date ? plan.liveUntil.getTime() : Date.parse(plan.liveUntil);
    /* An unparseable date is a deployment mistake, and the safe reading of
       it is the short one: a gift that expires too early is a complaint,
       one that never expires is a cost with no end. */
    if (!Number.isNaN(at)) return new Date(at);
    return new Date(from.getTime() + 7 * 86_400_000);
  }
  if (plan.daysLive === null) return null;
  return new Date(from.getTime() + plan.daysLive * 86_400_000);
}

/** Has a fixed-date plan's date already gone? Nothing should be sold after. */
export function planClosed(plan: Plan, now: Date = new Date()): boolean {
  if (!plan.liveUntil) return false;
  const at = Date.parse(plan.liveUntil);
  return !Number.isNaN(at) && at <= now.getTime();
}

/**
 * The cheapest thing anyone can buy — what the home page quotes as "from".
 *
 * Seasonal plans are left out: see `seasonal` on the Plan type.
 */
export function cheapestPaidPaise(): number {
  return Math.min(...PLANS.filter((p) => !isFree(p) && !p.seasonal).map((p) => p.amountPaise));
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
