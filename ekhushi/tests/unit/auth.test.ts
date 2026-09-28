import { describe, expect, it, vi } from "vitest";
import { toAccount, isAdminEmail } from "@/lib/auth";
import { safeNext } from "@/lib/auth-flow";

describe("who the button in the corner shows", () => {
  it("makes initials from a full name", () => {
    expect(toAccount("u", "Ayush Sharma", "a@b.in").initials).toBe("AS");
  });
  it("uses two letters when there is only one word", () => {
    expect(toAccount("u", "Ayush", "a@b.in").initials).toBe("AY");
  });
  it("falls back to the email when there is no name", () => {
    const a = toAccount("u", null, "ayush@example.in");
    expect(a.name).toBe("ayush");
    expect(a.initials).toBe("AY");
  });
  it("survives a name made only of punctuation", () => {
    expect(toAccount("u", "!!!", "x@y.in").initials).toBe("X");
  });
  it("handles a Devanagari name without mangling it", () => {
    const a = toAccount("u", "आयुष शर्मा", "a@b.in");
    expect(a.name).toBe("आयुष शर्मा");
    expect(a.initials).toBe("आश");
  });
});

describe("who is an administrator", () => {
  it("nobody, when the list is empty", () => {
    expect(isAdminEmail("anyone@example.in")).toBe(false);
    expect(isAdminEmail("")).toBe(false);
  });

  it("matches case-insensitively and ignores spacing in the list", async () => {
    vi.resetModules();
    process.env.ADMIN_EMAILS = " Boss@Example.in , other@example.in ";
    const { isAdminEmail: fresh } = await import("@/lib/auth");
    expect(fresh("boss@example.in")).toBe(true);
    expect(fresh("BOSS@EXAMPLE.IN")).toBe(true);
    expect(fresh("other@example.in")).toBe(true);
    expect(fresh("someone@example.in")).toBe(false);
    delete process.env.ADMIN_EMAILS;
    vi.resetModules();
  });
});

describe("where sign-in is allowed to send someone afterwards", () => {
  it("keeps a path on this site", () => {
    expect(safeNext("/account")).toBe("/account");
    expect(safeNext("/?x=1")).toBe("/?x=1");
  });

  it("refuses anywhere else — a sign-in link that lands on another site is phishing", () => {
    expect(safeNext("https://evil.example/steal")).toBe("/");
    expect(safeNext("//evil.example")).toBe("/");
    expect(safeNext("javascript:alert(1)")).toBe("/");
    expect(safeNext(null)).toBe("/");
    expect(safeNext("")).toBe("/");
  });
});
