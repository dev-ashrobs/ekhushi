import { describe, expect, it } from "vitest";
import { festivalWindow } from "@/lib/festival";

const at = (iso: string) => new Date(`${iso}+05:30`);

describe("when the Dussehra strip is on the home page", () => {
  it("is nothing for most of the year", () => {
    expect(festivalWindow(at("2026-06-01T12:00:00"))).toBeNull();
    expect(festivalWindow(at("2026-09-30T12:00:00"))).toBeNull();
  });

  it("appears a fortnight out, counting down", () => {
    expect(festivalWindow(at("2026-10-06T00:00:00"))).toEqual({ daysLeft: 14 });
    expect(festivalWindow(at("2026-10-19T09:00:00"))).toEqual({ daysLeft: 1 });
  });

  it("says today on the day itself", () => {
    expect(festivalWindow(at("2026-10-20T00:00:01"))).toEqual({ daysLeft: 0 });
    expect(festivalWindow(at("2026-10-20T23:59:00"))).toEqual({ daysLeft: 0 });
  });

  it("is gone the morning after, with nobody having to remember", () => {
    /* The whole reason the window is a date: a festival banner still up on
       the 21st is the clearest sign that nobody is minding the site. */
    expect(festivalWindow(at("2026-10-21T00:00:01"))).toBeNull();
    expect(festivalWindow(at("2026-11-01T12:00:00"))).toBeNull();
  });

  it("comes back by itself next year", () => {
    expect(festivalWindow(at("2027-10-08T12:00:00"))).toEqual({ daysLeft: 1 });
    expect(festivalWindow(at("2027-10-10T00:00:01"))).toBeNull();
  });

  it("stops appearing rather than guessing once the dates run out", () => {
    // Vijayadashami moves with the lunar calendar; no date here is better
    // than a computed one that is quietly wrong.
    expect(festivalWindow(at("2035-10-20T12:00:00"))).toBeNull();
  });
});
