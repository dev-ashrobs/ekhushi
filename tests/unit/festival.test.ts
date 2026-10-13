import { describe, expect, it } from "vitest";
import { festivalWindows } from "@/lib/festival";

const at = (iso: string) => new Date(`${iso}+05:30`);
/** Which festivals are showing, as ids — the only part most tests care about. */
const open = (iso: string) => festivalWindows(at(iso)).map((f) => f.occasionId);
const one = (iso: string, id: string) => festivalWindows(at(iso)).find((f) => f.occasionId === id);

describe("which festival strips are on the home page", () => {
  it("is nothing for most of the year", () => {
    expect(open("2026-06-01T12:00:00")).toEqual([]);
    expect(open("2026-08-30T12:00:00")).toEqual([]);
  });

  it("stops appearing rather than guessing once the dates run out", () => {
    /* These dates move with the lunar calendar; no date here is better than
       a computed one that is quietly wrong. */
    expect(open("2035-10-20T12:00:00")).toEqual([]);
    expect(open("2035-11-14T12:00:00")).toEqual([]);
  });

  it("leads with the festival there is still time to sell, not the nearest", () => {
    /* Mid-October 2026 has both: Dussehra five days away, Chhath a month.
       Chhath goes on top. By the time a festival is a week out most of its
       greetings have already been sent, so ordering by date alone puts the
       finished sale above the open one. */
    expect(open("2026-10-15T12:00:00")).toEqual(["chhath", "dussehra"]);
    expect(open("2026-10-25T12:00:00")).toEqual(["chhath"]);
  });
});

describe("the Dussehra strip", () => {
  it("appears a fortnight out, counting down", () => {
    expect(one("2026-10-06T00:00:00", "dussehra")?.daysLeft).toBe(14);
    expect(one("2026-10-19T09:00:00", "dussehra")?.daysLeft).toBe(1);
  });

  it("says today on the day itself", () => {
    expect(one("2026-10-20T00:00:01", "dussehra")?.daysLeft).toBe(0);
    expect(one("2026-10-20T23:59:00", "dussehra")?.daysLeft).toBe(0);
  });

  it("is gone the morning after, with nobody having to remember", () => {
    /* The whole reason the window is a date: a festival banner still up on
       the 21st is the clearest sign that nobody is minding the site. */
    expect(open("2026-10-21T00:00:01")).not.toContain("dussehra");
  });

  it("comes back by itself next year", () => {
    expect(one("2027-10-08T12:00:00", "dussehra")?.daysLeft).toBe(1);
    expect(open("2027-10-10T00:00:01")).not.toContain("dussehra");
  });
});

describe("the Chhath strip", () => {
  it("opens five weeks out, because the whole offer is buying early", () => {
    /* Chhath's lead-in is longer than Dussehra's on purpose. The greeting is
       sold on the promise that it stays up until the festival ends, and that
       promise is worth nothing if it cannot be bought until the week of. */
    expect(open("2026-10-08T12:00:00")).not.toContain("chhath");
    expect(one("2026-10-09T12:00:00", "chhath")?.daysLeft).toBe(35);
    expect(one("2026-11-12T09:00:00", "chhath")?.daysLeft).toBe(1);
  });

  it("stays up through all four days, not just the first", () => {
    /* Nahay Khay on the 13th through Usha Arghya on the 16th. A greeting
       opened on the fourth morning is still a greeting being opened, and
       the strip coming down on the 14th would say the festival was over
       while three quarters of it was still to come. */
    expect(one("2026-11-13T07:00:00", "chhath")?.daysLeft).toBe(0);
    expect(open("2026-11-14T12:00:00")).toContain("chhath");
    expect(open("2026-11-15T18:00:00")).toContain("chhath");
    expect(open("2026-11-16T06:30:00")).toContain("chhath");
  });

  it("is gone the morning after Usha Arghya", () => {
    expect(open("2026-11-17T00:00:01")).toEqual([]);
  });

  it("carries its own words, not Dussehra's", () => {
    const f = one("2026-11-01T12:00:00", "chhath");
    expect(f?.title).toContain("Chhath");
    expect(f?.sub).toContain("Chaar din");
  });
});
