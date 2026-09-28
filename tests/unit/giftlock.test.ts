import { beforeAll, describe, expect, it } from "vitest";

beforeAll(() => {
  process.env.APP_SECRET = "a-long-enough-test-secret-value";
});

describe("gift passwords", () => {
  it("verifies the right password and rejects the wrong one", async () => {
    const { hashPassword, verifyPassword } = await import("@/lib/giftlock");
    const stored = hashPassword("our anniversary");
    expect(stored.startsWith("scrypt$")).toBe(true);
    // the password itself must be nowhere in what we keep
    expect(stored).not.toContain("anniversary");
    expect(verifyPassword("our anniversary", stored)).toBe(true);
    expect(verifyPassword("Our anniversary", stored)).toBe(false);
    expect(verifyPassword("", stored)).toBe(false);
  });

  it("salts, so the same password stored twice looks different", async () => {
    const { hashPassword } = await import("@/lib/giftlock");
    expect(hashPassword("same")).not.toBe(hashPassword("same"));
  });

  it("an unlock cookie is useless on another gift", async () => {
    const { hashPassword, unlockToken, unlockTokenValid } = await import("@/lib/giftlock");
    const h = hashPassword("open sesame");
    const token = unlockToken("SLUG_A", h);
    expect(unlockTokenValid("SLUG_A", h, token)).toBe(true);
    expect(unlockTokenValid("SLUG_B", h, token)).toBe(false);
  });

  it("changing the password invalidates cookies already issued", async () => {
    const { hashPassword, unlockToken, unlockTokenValid } = await import("@/lib/giftlock");
    const old = hashPassword("first");
    const token = unlockToken("SLUG", old);
    const changed = hashPassword("second");
    expect(unlockTokenValid("SLUG", changed, token)).toBe(false);
  });

  it("stays switched off unless the server secret is long enough", async () => {
    const { secretUsable } = await import("@/lib/giftlock");
    expect(secretUsable("")).toBe(false);
    expect(secretUsable("short")).toBe(false);
    expect(secretUsable("a-long-enough-test-secret-value")).toBe(true);
  });
});
