import { describe, expect, it } from "vitest";
import { financialYear, formatInr, splitInclusiveGst } from "@/lib/money";
import { PLANS } from "@/lib/plans";

describe("GST is worked backwards out of the advertised price", () => {
  it("every plan's bill sums exactly to what is charged", () => {
    for (const p of PLANS) {
      const s = splitInclusiveGst(p.amountPaise);
      expect(s.basePaise + s.gstPaise).toBe(p.amountPaise);
      expect(s.totalPaise).toBe(p.amountPaise);
    }
  });

  // Rounding base and tax independently is what produces a bill that is a
  // paisa short of its own total. Sweep a wide range so that can never return.
  it("never drifts, across 20,000 amounts", () => {
    for (let paise = 100; paise <= 2_000_000; paise += 97) {
      const s = splitInclusiveGst(paise);
      expect(s.basePaise + s.gstPaise).toBe(paise);
      expect(s.gstPaise).toBeGreaterThanOrEqual(0);
    }
  });

  it("rejects non-integer amounts rather than silently rounding rupees", () => {
    expect(() => splitInclusiveGst(299.5)).toThrow();
    expect(() => splitInclusiveGst(-100)).toThrow();
  });
});

describe("formatInr", () => {
  it("renders paise as rupees with Indian digit grouping", () => {
    expect(formatInr(29900)).toBe("₹299.00");
    expect(formatInr(9900)).toBe("₹99.00");
    expect(formatInr(12345678)).toBe("₹1,23,456.78");
    expect(formatInr(5)).toBe("₹0.05");
  });
});

describe("financialYear", () => {
  it("rolls over on 1 April, not 1 January", () => {
    expect(financialYear(new Date("2026-03-31T00:00:00Z"))).toBe("2025-26");
    expect(financialYear(new Date("2026-04-01T00:00:00Z"))).toBe("2026-27");
    expect(financialYear(new Date("2026-12-31T00:00:00Z"))).toBe("2026-27");
  });
});

describe("GST can be switched off until the business is registered", () => {
  it("puts the whole amount in the base and nothing in tax at rate 0", () => {
    const s = splitInclusiveGst(29900, 0);
    expect(s.basePaise).toBe(29900);
    expect(s.gstPaise).toBe(0);
    expect(s.basePaise + s.gstPaise).toBe(s.totalPaise);
  });

  it("still balances at other rates", () => {
    for (const rate of [0, 0.05, 0.12, 0.18, 0.28]) {
      for (const amt of [9900, 29900, 79900, 12345]) {
        const s = splitInclusiveGst(amt, rate);
        expect(s.basePaise + s.gstPaise).toBe(amt);
      }
    }
  });
});

describe("free plans", () => {
  it("a zero-rupee plan has no tax and no base", async () => {
    const { PLANS, isFree } = await import("@/lib/plans");
    const free = PLANS.filter(isFree);
    expect(free.length).toBeGreaterThan(0);
    for (const p of free) {
      const s = splitInclusiveGst(p.amountPaise);
      expect(s.totalPaise).toBe(0);
      expect(s.gstPaise).toBe(0);
      expect(s.basePaise).toBe(0);
    }
  });

  it("a per-person cap only exists on free plans, where it is the point", async () => {
    const { PLANS, isFree } = await import("@/lib/plans");
    for (const p of PLANS) {
      if (p.maxPerOccasion !== undefined) expect(isFree(p)).toBe(true);
    }
  });
});
