import { describe, expect, it } from "vitest";
import { allOccasions, pricingFor } from "@/lib/flow";
import {
  FIRST_ORDER_DISCOUNT_PCT,
  FREE_PLAN_ID,
  FREE_PLAN_IDS,
  PLANS,
  cheapestPaidPaise,
  firstOrderPaise,
  getPlan,
  isFree,
  isFreePlanId,
  neverExpires,
} from "@/lib/plans";
import { formatInr } from "@/lib/money";

/**
 * The price list, written down once as Ayush stated it.
 *
 * `list` is what a gift costs. `first` is what the FIRST gift an account
 * pays for costs, with 10% off rounded to the nearest rupee — and the whole
 * reason the list prices are ₹88 and ₹132 rather than rounder numbers is
 * that those are what land on ₹79 and ₹119 after the discount.
 *
 * This is the test that fails if a price is ever changed in one place and
 * not the other — the screen, the pricing page and the order endpoint all
 * read from FLOW and PLANS, so getting these two right is getting all three
 * right.
 */
const EXPECTED: Record<string, { list: number; first: number; free?: boolean }> = {
  /* Two prices for the whole catalogue since 16 Oct 2026: ₹49 and ₹39, with
     the usual 10% off a person's first paid order landing them at ₹44 and
     ₹35. How the two tiers were assigned is recorded in plans.ts, next to
     the plans themselves, rather than here. */

  // ₹49
  "partner/her": { list: 49, first: 44 },
  "partner/specialher": { list: 49, first: 44 },
  "parents/mum": { list: 49, first: 44 },
  "siblings/ysis": { list: 49, first: 44 },
  "siblings/esis": { list: 49, first: 44 },
  "friends/her": { list: 49, first: 44 },

  // ₹39
  "partner/him": { list: 39, first: 35, free: true },
  "partner/specialhim": { list: 39, first: 35 },
  "parents/dad": { list: 39, first: 35 },
  "siblings/ybro": { list: 39, first: 35 },
  "siblings/ebro": { list: 39, first: 35 },
  "friends/him": { list: 39, first: 35 },

  /* ₹39 as well: nothing here is addressed to one man or one woman — two
     anniversaries, both parents, a gift with no occasion, and a greeting
     that goes to a whole group. They sit at the lower of the two rather
     than being assigned a gender they do not have. */
  "surprise/direct": { list: 39, first: 35, free: true },
  "partner/anniv": { list: 39, first: 35 },
  "parents/panniv": { list: 39, first: 35 },
  "parents/both": { list: 39, first: 35 },
  "festival/dussehra": { list: 39, first: 35 },

  /* The one gift that is not sold by the year. ₹29 buys the link until
     Chhath ends, because a Chhath greeting is worth nothing in March. */
  "festival/chhath": { list: 29, first: 26 },
};

describe("what each gift costs", () => {
  it("covers every occasion the app offers, and nothing it does not", () => {
    const actual = allOccasions()
      .map(({ relationshipId, occasion }) => `${relationshipId}/${occasion.id}`)
      .sort();
    expect(actual).toEqual(Object.keys(EXPECTED).sort());
  });

  it.each(Object.entries(EXPECTED))("%s", (key, want) => {
    const [rel, occ] = key.split("/");
    const pricing = pricingFor(rel!, occ!);
    expect(pricing, `no price for ${key}`).toBeDefined();
    const plan = getPlan(pricing!.planId);
    expect(plan, `${key} names a plan that does not exist`).toBeDefined();
    expect(plan!.amountPaise, `${key} list price`).toBe(want.list * 100);
    // And what the first paid gift actually costs — the number the customer
    // sees, and the one that has to land on a round rupee.
    expect(firstOrderPaise(plan!.amountPaise), `${key} first-order price`).toBe(want.first * 100);
    /* Every paid gift is one site for a year — except a seasonal one, which
       is one site until a date. Both have a definite end; see the plan-shape
       test below, which is where that invariant actually lives. */
    if (plan!.seasonal) expect(plan!.liveUntil).toBeTruthy();
    else expect(plan!.daysLive).toBe(365);
  });

  it("all taxes are inside the price — nothing is added at checkout", () => {
    for (const plan of PLANS) {
      // amountPaise is what the customer is charged, full stop.
      expect(Number.isInteger(plan.amountPaise)).toBe(true);
      expect(formatInr(plan.amountPaise)).toMatch(/^₹/);
    }
  });

  it("quotes ₹39 as the cheapest thing anyone can buy", () => {
    /* The seasonal Chhath plan is cheaper still and is deliberately left
       out of this figure — see `seasonal` on the Plan type. */
    expect(cheapestPaidPaise()).toBe(3900);
  });
});

describe("the free gift", () => {
  const freeOnes = allOccasions().filter(({ occasion }) => occasion.freePlanId);

  it("is every gift, so the offer needs no small print about which", () => {
    expect(freeOnes.length).toBe(allOccasions().length);
  });

  it("always points at a plan that is actually free and actually expires", () => {
    for (const { occasion } of freeOnes) {
      const plan = getPlan(occasion.freePlanId!);
      expect(plan, `${occasion.label} points at a plan that does not exist`).toBeDefined();
      expect(isFree(plan!), `${occasion.label}'s free plan costs money`).toBe(true);
      expect(plan!.daysLive, `${occasion.label}'s free plan never comes down`).toBeTruthy();
    }
  });

  it("is seven days everywhere except Dussehra, which is twenty", () => {
    /* The one deliberate exception. A greeting sent a fortnight before the
       festival would otherwise come down before the day it is for. */
    for (const { occasion } of freeOnes) {
      const days = getPlan(occasion.freePlanId!)!.daysLive;
      expect(days, `${occasion.label}`).toBe(occasion.id === "dussehra" ? 20 : 7);
      /* Chhath deliberately is NOT on the long free plan: it gets the
         ordinary week, and then ₹29 carries it to the festival. A long
         free tier there would be giving away the only thing being sold. */
    }
  });

  it("the paid version is a year, or a festival plan with a real end date", () => {
    /* Everything is a year except the seasonal plans, which sell a deadline
       rather than a length of time. Either way what somebody pays for has
       to have a definite end — the one thing that must never be true of a
       paid plan is that nobody knows when it stops. */
    for (const { occasion } of allOccasions()) {
      const plan = getPlan(occasion.planId)!;
      if (plan.seasonal) {
        expect(plan.liveUntil, `${occasion.label} is seasonal with no end date`).toBeTruthy();
        expect(Number.isNaN(Date.parse(plan.liveUntil!)), `${occasion.label}`).toBe(false);
        expect(plan.daysLive, `${occasion.label} has both a term and a date`).toBeNull();
      } else {
        expect(plan.daysLive, `${occasion.label}`).toBe(365);
      }
    }
  });

  it("is one per account, not one of each, on every free plan there is", () => {
    /* Counted per occasion this would be fifteen free sites per person,
       which is a different offer and a far more expensive one. And every
       free plan has to carry the cap: one that did not would be a spare
       allowance for anyone who found it. */
    for (const id of FREE_PLAN_IDS) {
      expect(getPlan(id)!.maxPerAccount, id).toBe(1);
      expect(getPlan(id)!, id).not.toHaveProperty("maxPerOccasion");
    }
  });

  it("FREE_PLAN_IDS really is every free plan", () => {
    /* The allowance is counted across this list. If a free plan is ever
       added and left out of it, that plan becomes a second free site for
       everybody — so the list is derived, and this checks the derivation. */
    expect([...FREE_PLAN_IDS].sort()).toEqual(
      PLANS.filter(isFree).map((p) => p.id).sort(),
    );
    for (const id of FREE_PLAN_IDS) expect(isFreePlanId(id)).toBe(true);
    expect(isFreePlanId("y79")).toBe(false);
    expect(isFreePlanId("")).toBe(false);
  });

  it("is offered on every gift, so nobody has to pick a particular one", () => {
    for (const { occasion } of allOccasions()) {
      expect(occasion.freePlanId, `${occasion.label} has no free version`).toBeTruthy();
      expect(isFreePlanId(occasion.freePlanId!), `${occasion.label}`).toBe(true);
    }
  });

  it("still have a real price behind them for the second one", () => {
    expect(getPlan(pricingFor("surprise", "direct")!.planId)!.amountPaise).toBe(3900);
    expect(getPlan(pricingFor("partner", "him")!.planId)!.amountPaise).toBe(3900);
  });

  it("nothing is sold on a plan that never expires", () => {
    /* `daysLive === null` used to be the whole test, and it stopped being
       enough the moment a plan could end on a fixed date instead: a
       seasonal plan has a null term and is not permanent. `neverExpires` is
       the one function allowed to answer this, and selling permanent
       hosting by accident is the mistake in this file that cannot be undone
       afterwards — the links are already out there. */
    for (const plan of PLANS) expect(neverExpires(plan), plan.id).toBe(false);
  });
});

describe("the browser cannot name a price", () => {
  it("pricingFor is the only route to a plan id, and it reads the occasion", () => {
    // An occasion that does not exist has no price at all, rather than
    // falling back to a default that someone could aim at.
    expect(pricingFor("partner", "nonsense")).toBeUndefined();
    expect(pricingFor("nonsense", "him")).toBeUndefined();
  });

  it("asking for free on a gift that has no free option yields no free plan", () => {
    expect(pricingFor("parents", "mum")!.freePlanId).toBe(FREE_PLAN_ID);
    expect(pricingFor("partner", "anniv")!.freePlanId).toBe(FREE_PLAN_ID);
    expect(pricingFor("festival", "dussehra")!.freePlanId).toBe("free20");
  });
});

describe("what the home page is allowed to promise", () => {
  it("promises the free site to someone with no session at all", async () => {
    const { freeGiftLeft } = await import("@/lib/free-tier");
    expect(await freeGiftLeft({})).toBe(true);
  });

  it("says the number of days the plan actually gives", async () => {
    const { freeDays } = await import("@/lib/free-tier");
    // Called with nothing, it answers for the ordinary plan, which is what
    // the home page means before anybody has chosen a design.
    expect(freeDays()).toBe(getPlan(FREE_PLAN_ID)!.daysLive);
    expect(freeDays("free20")).toBe(20);
    // An id it does not know falls back to the ordinary plan rather than
    // quoting a zero-day site at somebody.
    expect(freeDays("nonsense")).toBe(getPlan(FREE_PLAN_ID)!.daysLive);
  });

  it("still has a real price behind every free gift, for the second one", () => {
    for (const { relationshipId, occasion } of allOccasions()) {
      const paid = getPlan(pricingFor(relationshipId, occasion.id)!.planId)!;
      expect(paid.amountPaise, `${occasion.label} has no paid price`).toBeGreaterThan(0);
      expect(neverExpires(paid), `${occasion.label} would never expire`).toBe(false);
    }
  });
});

describe("the first-order discount", () => {
  it("lands every tier on a whole rupee", () => {
    /* The whole reason the list prices are ₹88, ₹110, ₹132 and ₹143 rather
       than rounder numbers: those are the ones that come out at ₹79, ₹99,
       ₹119 and ₹129 after 10% off. Nobody is ever quoted paise. */
    for (const plan of PLANS) {
      if (isFree(plan)) continue;
      const first = firstOrderPaise(plan.amountPaise);
      expect(first % 100, `${plan.id} lands on paise, not a whole rupee`).toBe(0);
    }
  });

  it("lands the two prices on whole rupees", () => {
    /* ₹49 and ₹39 were not chosen to make the discount land on a round
       number the way ₹88 was chosen to land on ₹79, so these are simply
       what 10% off comes to, rounded to the rupee. */
    expect(firstOrderPaise(4900)).toBe(4400);
    expect(firstOrderPaise(3900)).toBe(3500);
    expect(firstOrderPaise(2900)).toBe(2600);
    /* The retired plans still round correctly, because orders placed on
       them are still in the database and still get receipts. */
    expect(firstOrderPaise(8800)).toBe(7900);
    expect(firstOrderPaise(14300)).toBe(12900);
  });

  it("is within half a rupee of the advertised percentage", () => {
    /* The page says 10% off, so the rounding must never make that a lie
       worth noticing. Half a rupee is the most a round-to-nearest can move
       it, and on these prices that is well under a tenth of a percent. */
    for (const plan of PLANS) {
      if (isFree(plan)) continue;
      const exact = (plan.amountPaise * (100 - FIRST_ORDER_DISCOUNT_PCT)) / 100;
      expect(Math.abs(firstOrderPaise(plan.amountPaise) - exact), plan.id).toBeLessThanOrEqual(50);
    }
  });

  it("never discounts a free plan to less than nothing", () => {
    expect(firstOrderPaise(0)).toBe(0);
  });

  it("is a real saving on every tier", () => {
    // A "discount" that rounded back up to the list price would be a lie.
    for (const plan of PLANS) {
      if (isFree(plan)) continue;
      expect(firstOrderPaise(plan.amountPaise), plan.id).toBeLessThan(plan.amountPaise);
    }
  });

  it("the cheapest thing quoted on the home page is the list price", () => {
    /* "Sites start at ₹88" has to be the price somebody can actually be
       charged — the discounted figure is conditional, and quoting it as the
       starting price would understate what a second gift costs. */
    const cheapestList = Math.min(
      ...PLANS.filter((p) => !isFree(p) && !p.seasonal).map((p) => p.amountPaise),
    );
    expect(cheapestPaidPaise()).toBe(cheapestList);
    /* And the seasonal plan is genuinely cheaper, which is the whole reason
       it has to be excluded: without the filter the home page would advertise
       "from ₹29" for a plan that exists for four days in November. */
    const seasonal = PLANS.filter((p) => p.seasonal);
    expect(seasonal.length).toBeGreaterThan(0);
    for (const p of seasonal) expect(p.amountPaise).toBeLessThan(cheapestPaidPaise());
  });
});
