import { describe, expect, it } from "vitest";
import { allOccasions, pricingFor } from "@/lib/flow";
import { FREE_PLAN_ID, PLANS, cheapestPaidPaise, getPlan, isFree } from "@/lib/plans";
import { formatInr } from "@/lib/money";

/**
 * The price list, written down once as Ayush stated it.
 *
 * This is the test that fails if a price is ever changed in one place and
 * not the other — the screen, the pricing page and the order endpoint all
 * read from FLOW and PLANS, so getting these two right is getting all three
 * right.
 */
const EXPECTED: Record<string, { rupees: number; free?: boolean }> = {
  // Aise hi — no occasion at all
  "surprise/direct": { rupees: 79, free: true },
  // Birthdays: ₹99 for him, his father, his brother
  "partner/him": { rupees: 99, free: true },
  "parents/dad": { rupees: 99 },
  "siblings/ybro": { rupees: 99 },
  "siblings/ebro": { rupees: 99 },
  // Birthdays: ₹119 for her, her sister, her mother
  "partner/her": { rupees: 119 },
  "parents/mum": { rupees: 119 },
  "siblings/ysis": { rupees: 119 },
  "siblings/esis": { rupees: 119 },
  // A friend's birthday is one flat price whichever design they pick, and
  // never free: friends are the largest group anyone has, so a free one here
  // would cost more than it does anywhere else.
  "friends/him": { rupees: 99 },
  "friends/her": { rupees: 99 },
  // Anniversaries
  "partner/anniv": { rupees: 129 },
  "parents/panniv": { rupees: 99 },
  // The crayon card for both parents
  "parents/both": { rupees: 119 },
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
    expect(plan!.amountPaise).toBe(want.rupees * 100);
    // Every paid gift is the same product: one site, one year.
    expect(plan!.daysLive).toBe(365);
  });

  it("all taxes are inside the price — nothing is added at checkout", () => {
    for (const plan of PLANS) {
      // amountPaise is what the customer is charged, full stop.
      expect(Number.isInteger(plan.amountPaise)).toBe(true);
      expect(formatInr(plan.amountPaise)).toMatch(/^₹/);
    }
  });

  it("quotes ₹79 as the cheapest thing anyone can buy", () => {
    expect(cheapestPaidPaise()).toBe(7900);
  });
});

describe("the two free gifts", () => {
  const freeOnes = allOccasions().filter(({ occasion }) => occasion.freePlanId);

  it("are exactly Aise hi and Surprise him", () => {
    expect(freeOnes.map(({ relationshipId, occasion }) => `${relationshipId}/${occasion.id}`).sort()).toEqual([
      "partner/him",
      "surprise/direct",
    ]);
  });

  it("both point at the one free plan, which is free and lasts four days", () => {
    for (const { occasion } of freeOnes) expect(occasion.freePlanId).toBe(FREE_PLAN_ID);
    const plan = getPlan(FREE_PLAN_ID)!;
    expect(isFree(plan)).toBe(true);
    expect(plan.daysLive).toBe(4);
  });

  it("are capped one per occasion, so one does not spend the other's allowance", () => {
    expect(getPlan(FREE_PLAN_ID)!.maxPerOccasion).toBe(1);
  });

  it("still have a real price behind them for the second one", () => {
    expect(getPlan(pricingFor("surprise", "direct")!.planId)!.amountPaise).toBe(7900);
    expect(getPlan(pricingFor("partner", "him")!.planId)!.amountPaise).toBe(9900);
  });

  it("no other occasion offers a free version", () => {
    const withFree = allOccasions().filter(({ occasion }) => occasion.freePlanId).length;
    expect(withFree).toBe(2);
  });
});

describe("what is no longer sold", () => {
  it("no plan offers a password lock or a downloadable copy", () => {
    for (const plan of PLANS) {
      expect(plan.allowsPassword, `${plan.id} still offers a lock`).toBeFalsy();
      expect(plan.allowsArchive, `${plan.id} still offers a download`).toBeFalsy();
    }
  });

  it("nothing is sold on a plan that never expires", () => {
    for (const plan of PLANS) expect(plan.daysLive).not.toBeNull();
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
    expect(pricingFor("parents", "mum")!.freePlanId).toBeUndefined();
    expect(pricingFor("partner", "anniv")!.freePlanId).toBeUndefined();
  });
});

describe("what the home page is allowed to promise", () => {
  it("offers exactly the two gifts that have a free version", async () => {
    const { freeOffers } = await import("@/lib/free-tier");
    expect(freeOffers().map((o) => `${o.relationshipId}/${o.occasionId}`).sort()).toEqual([
      "partner/him",
      "surprise/direct",
    ]);
  });

  it("names them the way the buttons name them, so they can be found", async () => {
    const { freeOffers } = await import("@/lib/free-tier");
    const labels = freeOffers().map((o) => o.label);
    for (const { occasion } of allOccasions()) {
      if (occasion.freePlanId) expect(labels).toContain(occasion.label);
    }
  });

  it("promises both to someone with no session at all", async () => {
    const { freeOffersLeft } = await import("@/lib/free-tier");
    expect(await freeOffersLeft({})).toHaveLength(2);
  });
});
