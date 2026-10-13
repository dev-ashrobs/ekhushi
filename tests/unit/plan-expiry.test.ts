import { describe, expect, it } from "vitest";
import { PLANS, expiryFor, getPlan, neverExpires, planClosed } from "@/lib/plans";

/**
 * When a gift goes offline.
 *
 * This is the money logic. A plan that expires too early is a complaint; one
 * that never expires is a cost with no end and a promise that cannot be taken
 * back, because the links are already out there. Both failures are quiet —
 * nobody notices either until months later — which is why they are pinned
 * down here rather than left to the two call sites.
 */

const JAN = new Date("2026-01-10T12:00:00+05:30");

describe("how long a plan keeps a gift online", () => {
  it("counts days forward for an ordinary plan", () => {
    const got = expiryFor({ daysLive: 7 }, JAN);
    expect(got).toEqual(new Date("2026-01-17T12:00:00+05:30"));
  });

  it("uses the fixed date for a festival plan, however early it was bought", () => {
    /* The whole reason the field exists. A Chhath greeting bought a month
       early and one bought the night before are worth the same, because both
       are worthless on the 18th. */
    const plan = { daysLive: null, liveUntil: "2026-11-17T23:59:59+05:30" };
    const early = expiryFor(plan, new Date("2026-10-01T09:00:00+05:30"));
    const late = expiryFor(plan, new Date("2026-11-15T22:00:00+05:30"));
    expect(early).toEqual(late);
    expect(early).toEqual(new Date("2026-11-17T23:59:59+05:30"));
  });

  it("takes a Date as readily as a string, because the database returns one", () => {
    /* Called with a PLANS entry at checkout, where the date is ISO text, and
       with the row read back out of Postgres at settlement, where drizzle has
       already made it a Date. The two disagreeing would mean a plan meant one
       thing when it was sold and another when it was paid for. */
    const asText = expiryFor({ daysLive: null, liveUntil: "2026-11-17T23:59:59+05:30" }, JAN);
    const asDate = expiryFor({ daysLive: null, liveUntil: new Date("2026-11-17T23:59:59+05:30") }, JAN);
    expect(asText).toEqual(asDate);
  });

  it("falls back to a short term rather than forever when the date is nonsense", () => {
    /* A date that does not parse is a deployment mistake. The safe reading of
       it is the SHORT one — a week — because the alternative is handing out
       permanent hosting that cannot be withdrawn. */
    const got = expiryFor({ daysLive: null, liveUntil: "not a date" }, JAN);
    expect(got).toEqual(new Date("2026-01-17T12:00:00+05:30"));
  });

  it("is only forever when there is no date and no term at all", () => {
    expect(expiryFor({ daysLive: null }, JAN)).toBeNull();
  });
});

describe("what counts as a plan that never expires", () => {
  it("is not simply a null term any more", () => {
    /* `daysLive === null` meant "forever" until a plan could end on a fixed
       date instead. Reading it that way now would sell permanent hosting for
       ₹29 — the one mistake in this area that cannot be undone afterwards. */
    expect(neverExpires({ id: "x", name: "x", amountPaise: 1, daysLive: null, live: "" })).toBe(true);
    expect(
      neverExpires({
        id: "x",
        name: "x",
        amountPaise: 1,
        daysLive: null,
        liveUntil: "2026-11-17T23:59:59+05:30",
        live: "",
      }),
    ).toBe(false);
  });

  it("is true of nothing actually on sale", () => {
    for (const plan of PLANS) expect(neverExpires(plan), plan.id).toBe(false);
  });
});

describe("a festival plan after its festival", () => {
  const chhath = getPlan("chhath29")!;

  it("is open while the festival is still coming, and on the day", () => {
    expect(planClosed(chhath, new Date("2026-10-13T12:00:00+05:30"))).toBe(false);
    expect(planClosed(chhath, new Date("2026-11-15T17:00:00+05:30"))).toBe(false);
    expect(planClosed(chhath, new Date("2026-11-17T23:00:00+05:30"))).toBe(false);
  });

  it("is closed afterwards, so nobody pays for a link that expires instantly", () => {
    expect(planClosed(chhath, new Date("2026-11-18T00:30:00+05:30"))).toBe(true);
    expect(planClosed(chhath, new Date("2027-01-01T12:00:00+05:30"))).toBe(true);
  });

  it("never closes a plan sold by the year", () => {
    expect(planClosed(getPlan("y99")!, new Date("2030-01-01T00:00:00+05:30"))).toBe(false);
  });

  it("is still live a day past the last arghya, not the moment it ends", () => {
    /* Usha Arghya is the morning of the 16th. Somebody opening the link over
       breakfast that day must not find it gone, so the plan runs to the end
       of the 17th. */
    expect(planClosed(chhath, new Date("2026-11-16T09:00:00+05:30"))).toBe(false);
  });
});
