import { expect, test } from "@playwright/test";

test("health endpoint reports the database and the activation blockers", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.status).toBe("ok");
  expect(body.database).toBe("up");
  // Placeholders are reported rather than silently shipped — this is the
  // thing that fails Razorpay activation, so it is visible from day one.
  expect(Array.isArray(body.unfilledBusinessFields)).toBe(true);
});

test("policy pages are in the HTML before any JavaScript runs", async ({ browser }) => {
  // Razorpay's checker fetches these URLs. A page that only fills in after a
  // client render can come back empty to it and be rejected, so this test
  // loads them with JavaScript switched off.
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();

  for (const [slug, needle] of [
    ["refunds", "Within 24 hours of payment"],
    ["privacy", "Who can see a gift site"],
    ["terms", "Governing law"],
    ["delivery", "Nothing is shipped"],
    ["contact", "Grievance Redressal Officer"],
    ["pricing", "All prices are in Indian Rupees"],
    ["about", "Why it exists"],
  ] as const) {
    const res = await page.goto(`/legal/${slug}`);
    expect(res?.status(), slug).toBe(200);
    await expect(page.locator("body"), slug).toContainText(needle);
  }
  await ctx.close();
});

test("the pricing page never claims GST that is not being charged", async ({ page }) => {
  await page.goto("/legal/pricing");
  const text = (await page.locator("body").innerText()).toLowerCase();
  const charging = text.includes("include gst");
  const notRegistered = text.includes("not currently registered under gst");
  // Exactly one of the two must be true. Saying both, or neither, means the
  // page is describing a tax position the business is not actually in.
  expect(charging !== notRegistered).toBe(true);
  if (notRegistered) expect(text).not.toContain("gstin");
});

test("the pricing page states every free duration it actually gives", async ({ page }) => {
  /* Two free plans now: seven days for everything, twenty for Dussehra.
     The page used to quote one figure. A duration printed here that the
     server does not honour is a misleading advertisement, and the sentence
     is built from the flow precisely so it cannot drift — this checks the
     result rather than trusting that. */
  await page.goto("/legal/pricing");
  const text = await page.locator("body").innerText();

  expect(text).toContain("live for 7 days");
  expect(text).toContain("Dussehra greetings, which is live for 20 days");

  /* The old copy said a free site could be upgraded "for 7 days after it has
     come down", while the next clause said content is held for 30. One of
     those was wrong and it was the seven. */
  expect(text).not.toMatch(/for 7 days after it has come down/);
  expect(text).toContain("we hold your content for 30 days");
});

test("the app's pages carry a strict, nonce-based CSP", async ({ request }) => {
  const res = await request.get("/legal/privacy");
  const csp = res.headers()["content-security-policy"] ?? "";
  expect(csp).toContain("nonce-");
  expect(csp).toContain("strict-dynamic");
  // an injected <script> has no nonce, so it cannot run
  expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("object-src 'none'");
});

test("the hardening headers are present on every page", async ({ request }) => {
  const h = (await request.get("/legal/about")).headers();
  expect(h["strict-transport-security"]).toContain("max-age=");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["permissions-policy"]).toContain("camera=()");
  expect(h["cross-origin-opener-policy"]).toBe("same-origin");
});

test("a cross-site POST is refused", async ({ request }) => {
  const res = await request.post("/api/drafts", {
    headers: { origin: "https://evil.example" },
    data: { relationshipId: "surprise", occasionId: "direct", content: { to: "X" } },
  });
  expect(res.status()).toBe(403);
});

test("an oversized draft is refused rather than stored", async ({ request }) => {
  const res = await request.post("/api/drafts", {
    data: {
      relationshipId: "surprise",
      occasionId: "direct",
      content: { to: "X", notes: "y".repeat(200_000) },
    },
  });
  expect(res.status()).toBe(400);
  expect((await res.json()).error.message).toContain("too large");
});
