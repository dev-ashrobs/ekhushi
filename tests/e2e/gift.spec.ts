import { expect, test, type APIRequestContext } from "@playwright/test";
import { signIn } from "./_signin";

/* A new account for every test: the free-gift allowance is per account,
   so a shared one would make these depend on their own order. */
test.beforeEach(async ({ request }) => {
  await signIn(request);
});

async function publishGift(
  request: APIRequestContext,
  occasion: { relationshipId: string; occasionId: string; content: Record<string, string> },
) {
  const draft = await (await request.post("/api/drafts", { data: occasion })).json();
  const order = await (await request.post("/api/orders", { data: { draftId: draft.id } })).json();
  await request.post("/api/dev/settle", { data: { orderId: order.orderId } });
  const paid = await (await request.get(`/api/orders/${order.orderId}`)).json();
  expect(paid.status).toBe("paid");
  return paid.slug as string;
}

test("a published gift serves the real template with the person's own words", async ({ request, page }) => {
  const slug = await publishGift(request, {
    relationshipId: "parents",
    occasionId: "mum",
    content: {
      to: "Mumma",
      from: "Riya",
      things: "She knows before I say a word.\nFood appears on bad days.",
    },
  });

  const res = await page.goto(`/g/${slug}`);
  expect(res?.status()).toBe(200);

  // the template's own stylesheet, served from the shared cacheable copy
  const html = (await res?.text()) ?? "";
  expect(html).toContain("/t/for-mum-garden/styles.css");
  expect(html).toContain("Mumma");
  expect(html).toContain("She knows before I say a word.");
  expect(html).not.toContain('src="config.js"');

  // and it actually runs: the template paints the name into the page
  await expect(page.locator("body")).toContainText("Mumma");
});

test("the gift page is cacheable and marked not to be indexed", async ({ request }) => {
  const slug = await publishGift(request, {
    relationshipId: "siblings",
    occasionId: "ebro",
    content: { to: "Bhaiya", from: "Ankit", moments: "The window incident." },
  });

  const res = await request.get(`/g/${slug}`);
  const cache = res.headers()["cache-control"] ?? "";
  // s-maxage is what puts the page on the CDN; the one-hour ceiling means a
  // missed purge heals within the hour instead of serving an expired gift.
  expect(cache).toContain("s-maxage=3600");
  expect(cache).toContain("stale-while-revalidate");
  expect(res.headers()["x-robots-tag"]).toContain("noindex");
});

test("serving a gift twice reads the database once", async ({ request }) => {
  const slug = await publishGift(request, {
    relationshipId: "surprise",
    occasionId: "direct",
    content: { to: "Neha", from: "Sam", notes: "Chai banate waqt do cup nikal liye." },
  });

  await request.get(`/g/${slug}`); // first view: renders, caches
  const before = (await (await request.get("/api/health")).json()).queries as number;

  for (let i = 0; i < 5; i++) await request.get(`/g/${slug}`);

  const after = (await (await request.get("/api/health")).json()).queries as number;
  // /api/health itself runs one query per call, so the only growth allowed is
  // the two health checks. Five gift views must add nothing.
  expect(after - before).toBeLessThanOrEqual(1);
});

test("a multi-page template links between its own pages under the gift's URL", async ({ request, page }) => {
  const slug = await publishGift(request, {
    relationshipId: "partner",
    occasionId: "her",
    content: { to: "Priya", from: "Kabir", memories: "The day we met.\nThe ordinary Tuesday." },
  });

  await page.goto(`/g/${slug}`);
  const href = await page.locator('a[href*="timeline.html"]').first().getAttribute("href");
  expect(href).toBe(`/g/${slug}/timeline.html`);

  const timeline = await page.goto(`/g/${slug}/timeline.html`);
  expect(timeline?.status()).toBe(200);
  // The timeline page shows the memories, not the name — assert what the
  // page is actually for rather than what the cover page says.
  await expect(page.locator("body")).toContainText("The day we met.");
  await expect(page.locator("body")).toContainText("The ordinary Tuesday.");
});

test("an unknown slug and an unknown page both give a plain 404", async ({ request }) => {
  expect((await request.get("/g/doesnotexist")).status()).toBe(404);
  const slug = await publishGift(request, {
    relationshipId: "parents",
    occasionId: "dad",
    content: { to: "Papa", from: "Ananya", powers: "Fixes anything." },
  });
  expect((await request.get(`/g/${slug}/nope.html`)).status()).toBe(404);
});

test("an unpaid gift is not reachable", async ({ request }) => {
  const draft = await (
    await request.post("/api/drafts", {
      data: { relationshipId: "parents", occasionId: "both", content: { to: "Ma Pa", from: "Ishan", promises: "One hug." } },
    })
  ).json();
  const order = await (await request.post("/api/orders", { data: { draftId: draft.id } })).json();
  const status = await (await request.get(`/api/orders/${order.orderId}`)).json();
  expect(status.status).toBe("created");
  expect(status.slug).toBeNull();
});

test("a gift page carries a hash-based CSP that still allows its own scripts", async ({ request, page }) => {
  const slug = await publishGift(request, {
    relationshipId: "parents",
    occasionId: "dad",
    content: { to: "Papa", from: "Ananya", powers: "Fixes anything by staring at it." },
  });

  const res = await request.get(`/g/${slug}`);
  const csp = res.headers()["content-security-policy"] ?? "";
  // hashes, not a nonce: this response is cached and shared between viewers
  expect(csp).toMatch(/script-src 'self' 'sha256-[^']+' 'sha256-[^']+'/);
  expect(csp).not.toContain("unsafe-inline'; script");
  expect(csp).toContain("object-src 'none'");

  // and the page must actually still work under it — no blocked scripts
  const violations: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && /Content Security Policy/i.test(m.text())) violations.push(m.text());
  });
  await page.goto(`/g/${slug}`);
  await expect(page.locator("body")).toContainText("Papa");
  expect(violations, violations.join("\n")).toHaveLength(0);
});

test("every gift page offers a way to report it", async ({ request }) => {
  const slug = await publishGift(request, {
    relationshipId: "siblings",
    occasionId: "ysis",
    content: { to: "Anu", from: "Vik", moments: "She taught me how to answer relatives." },
  });
  const html = await (await request.get(`/g/${slug}`)).text();
  expect(html).toContain("Report this page");
  expect(html).toContain("/legal/contact");
});
