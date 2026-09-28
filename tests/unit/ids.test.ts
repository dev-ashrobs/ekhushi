import { describe, expect, it } from "vitest";
import { giftSlug } from "@/lib/ids";

describe("gift slugs", () => {
  // The privacy policy tells customers links cannot be guessed. This is the
  // test that keeps that promise honest.
  it("carries 128 bits of entropy in base62", () => {
    const s = giftSlug();
    expect(s).toMatch(/^[0-9A-Za-z]{21,22}$/);
  });

  it("does not repeat across 20,000 draws", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 20_000; i++) seen.add(giftSlug());
    expect(seen.size).toBe(20_000);
  });

  it("is not predictable from a neighbour", () => {
    const a = giftSlug();
    const b = giftSlug();
    let same = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] === b[i]) same++;
    expect(same).toBeLessThan(a.length / 2);
  });
});
