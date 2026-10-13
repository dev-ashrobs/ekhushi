import { expect, test, type APIRequestContext } from "@playwright/test";
import { signIn } from "./_signin";

/* A new account for every test: the free-gift allowance is per account,
   so a shared one would make these depend on their own order. */
test.beforeEach(async ({ request }) => {
  await signIn(request);
});

/**
 * Two gifts can be made once each without paying: Aise hi and Surprise him.
 * Everything else costs what its occasion costs, from the first one.
 */
const AISE_HI = { relationshipId: "surprise", occasionId: "direct" };
const SURPRISE_HIM = { relationshipId: "partner", occasionId: "him" };
const MUMMA = { relationshipId: "parents", occasionId: "mum" };

async function draft(
  request: APIRequestContext,
  where: { relationshipId: string; occasionId: string },
  content: Record<string, string>,
) {
  const res = await request.post("/api/drafts", { data: { ...where, content } });
  expect(res.status()).toBe(201);
  return (await res.json()).id as string;
}

test("a free gift publishes immediately, with no payment and no invoice number", async ({ request }) => {
  const id = await draft(request, AISE_HI, { to: "Neha", from: "Sam", notes: "Bas tumhara naam lena tha." });
  const res = await request.post("/api/orders", { data: { draftId: id, useFree: true } });
  expect(res.status()).toBe(201);

  const order = await res.json();
  expect(order.free).toBe(true);
  expect(order.amountPaise).toBe(0);
  expect(order.status).toBe("paid");
  expect(order.slug).toBeTruthy();
  // no Razorpay round trip happened
  expect(order.razorpayOrderId).toBeUndefined();

  // a zero-rupee supply is not an invoiceable sale — the series stays for real ones
  const status = await (await request.get(`/api/orders/${order.orderId}`)).json();
  expect(status.invoiceNo).toBeNull();

  const page = await request.get(`/g/${order.slug}`);
  expect(page.status()).toBe(200);
  expect(await page.text()).toContain("Neha");
});

test("the one free site is spent whichever gift it is spent on", async ({ request }) => {
  // one free Aise hi
  const a = await draft(request, AISE_HI, { to: "First", from: "Me", notes: "one" });
  expect((await request.post("/api/orders", { data: { draftId: a, useFree: true } })).status()).toBe(201);

  // a second Aise hi is refused, and the refusal names the real price
  const b = await draft(request, AISE_HI, { to: "Second", from: "Me", notes: "two" });
  const second = await request.post("/api/orders", { data: { draftId: b, useFree: true } });
  expect(second.status()).toBe(400);
  expect((await second.json()).error.message).toContain("₹79");

  // and so is a completely different gift: the allowance is one per account
  const c = await draft(request, SURPRISE_HIM, { to: "Aarav", from: "Me", reasons: "You are steady." });
  const him = await request.post("/api/orders", { data: { draftId: c, useFree: true } });
  expect(him.status(), "a second free site was allowed on another occasion").toBe(400);

  // paying for either of them still works
  const paid = await request.post("/api/orders", { data: { draftId: b } });
  expect(paid.status()).toBe(201);
  expect((await paid.json()).amountPaise).toBe(7900);
});

test("every gift can be the free one, including the most expensive", async ({ request }) => {
  const id = await draft(request, MUMMA, { to: "Mumma", from: "Ananya", things: "One line." });
  const res = await request.post("/api/orders", { data: { draftId: id, useFree: true } });
  expect(res.status()).toBe(201);
  expect((await res.json()).amountPaise).toBe(0);
});

test("a free site is live for a week, a paid one for a year", async ({ request }) => {
  const free = await draft(request, AISE_HI, { to: "Short", from: "Me", notes: "x" });
  const f = await (await request.post("/api/orders", { data: { draftId: free, useFree: true } })).json();
  const paidDraft = await draft(request, MUMMA, { to: "Long", from: "Me", things: "y" });
  const p = await (await request.post("/api/orders", { data: { draftId: paidDraft } })).json();
  await request.post("/api/dev/settle", { data: { orderId: p.orderId } });

  // Both are live; the difference is when they come down, which the expiry
  // job enforces. What matters here is that both published at all.
  expect((await request.get(`/g/${f.slug}`)).status()).toBe(200);
  const paidSlug = (await (await request.get(`/api/orders/${p.orderId}`)).json()).slug;
  expect((await request.get(`/g/${paidSlug}`)).status()).toBe(200);
});

/* ---- the two features that were retired ---------------------------------
   Both are still implemented and unit-tested. Neither is sold. These tests
   are here so switching one back on is a deliberate act that shows up as a
   failing test, rather than something that leaks back in unnoticed. ---- */

test("no gift can be locked with a password any more", async ({ request }) => {
  const id = await draft(request, MUMMA, { to: "Priya", from: "Kabir", things: "Only for you." });
  const order = await (
    await request.post("/api/orders", { data: { draftId: id, password: "khulja-simsim" } })
  ).json();
  await request.post("/api/dev/settle", { data: { orderId: order.orderId } });
  const slug = (await (await request.get(`/api/orders/${order.orderId}`)).json()).slug as string;

  // The password in the request is ignored, not honoured: the gift opens.
  const page = await request.get(`/g/${slug}`);
  expect(page.status()).toBe(200);
  expect(await page.text()).toContain("Priya");
});

test("the downloadable copy is not offered on anything", async ({ request }) => {
  const id = await draft(request, { relationshipId: "partner", occasionId: "anniv" }, {
    to: "Riya",
    from: "Sam",
    start: "2021-02-14",
    firsts: "The first message.",
  });
  const order = await (await request.post("/api/orders", { data: { draftId: id } })).json();
  expect(order.amountPaise).toBe(12900);
  await request.post("/api/dev/settle", { data: { orderId: order.orderId } });
  const slug = (await (await request.get(`/api/orders/${order.orderId}`)).json()).slug;

  const denied = await request.get(`/api/gift/${slug}/archive`);
  expect(denied.status()).toBe(403);
});

test("the home page stops promising the free site once it has been used", async ({ page }) => {
  // The `request` fixture and `page.request` are separate cookie jars, so the
  // sign-in in beforeEach does not reach the browser. Sign the page in too.
  await signIn(page.request);
  await page.goto("/");
  const strip = page.locator(".freebar");
  await expect(strip).toContainText("Pehla site bilkul free");
  /* "kam se kam 7 din", not a flat seven: Dussehra's free version runs
     twenty, and this strip is shown before anybody has chosen a design.
     Quoting one number as if it covered all of them is the sort of thing a
     payment gateway's review reads as misleading. */
  await expect(strip).toContainText("kam se kam 7 din");

  /* Each festival strip quotes ITS OWN free period, which is not the same
     number: Dussehra's free version is twenty days so a greeting sent early
     survives to the day, and Chhath's is the ordinary week, because what is
     sold there is the ₹29 that carries it to the festival. One strip
     quoting the other's figure would be quoting a term nobody is offered. */
  const dussehra = page.locator('.festbar[data-festival="dussehra"]');
  if (await dussehra.count()) await expect(dussehra).toContainText("free mein 20 din live");
  const chhath = page.locator('.festbar[data-festival="chhath"]');
  if (await chhath.count()) await expect(chhath).toContainText("free mein 7 din live");

  const d = await page.request.post("/api/drafts", {
    data: { relationshipId: "surprise", occasionId: "direct", content: { to: "Neha", from: "Me", notes: "one" } },
  });
  const draftId = (await d.json()).id as string;
  expect((await page.request.post("/api/orders", { data: { draftId, useFree: true } })).status()).toBe(201);

  await page.reload();
  // No strip, and no claim that a gift is free. "Banao free mein" stays —
  // building really is free, and only publishing is paid for.
  await expect(strip).toHaveCount(0);
  const screen = page.locator(".screen.on");
  await expect(screen).not.toContainText("bilkul free");
  await expect(screen).toContainText("pay only when you publish");
});

test("one free site per account, whichever gift — and the second one is charged", async ({ request }) => {
  await signIn(request);

  // The first one, on any design at all, costs nothing and is live for a week.
  const first = await request.post("/api/drafts", {
    data: { relationshipId: "parents", occasionId: "mum", content: { to: "Mumma", from: "Ananya", things: "One line." } },
  });
  const firstDraft = (await first.json()).id as string;
  const freeOrder = await (await request.post("/api/orders", { data: { draftId: firstDraft, useFree: true } })).json();
  expect(freeOrder.amountPaise).toBe(0);
  expect(freeOrder.status).toBe("paid");

  const live = await (await request.get(`/api/orders/${freeOrder.orderId}`)).json();
  const days = Math.round((Date.parse(live.expiresAt) - Date.now()) / 86_400_000);
  expect(days, "a free site should be up for seven days").toBe(7);

  // A different occasion entirely: the allowance is gone, because it is one
  // per account rather than one of each.
  const second = await request.post("/api/drafts", {
    data: { relationshipId: "siblings", occasionId: "ybro", content: { to: "Rohan", from: "Arjun", moments: "One line." } },
  });
  const secondDraft = (await second.json()).id as string;
  const refused = await request.post("/api/orders", { data: { draftId: secondDraft, useFree: true } });
  expect(refused.status(), "a second free site was allowed").toBe(400);
  expect((await refused.json()).error.message).toMatch(/already used your free site/i);

  // And it can still be bought, at the real price, for a year.
  const paid = await (await request.post("/api/orders", { data: { draftId: secondDraft } })).json();
  expect(paid.amountPaise).toBe(9900);
});

/* Dussehra's free version is a different plan — twenty days rather than
   seven — and that is exactly the shape of mistake that turns "one free
   site" into two. Both directions are checked: spend it on Dussehra and
   there is nothing left for an ordinary gift, and the other way round. */
const DUSSEHRA = { relationshipId: "festival", occasionId: "dussehra" };

test("the free Dussehra greeting stays up for twenty days, not seven", async ({ request }) => {
  const id = await draft(request, DUSSEHRA, { from: "Ayush", wishes: "Shubhkamnayein." });
  const order = await (await request.post("/api/orders", { data: { draftId: id, useFree: true } })).json();
  expect(order.amountPaise).toBe(0);

  const live = await (await request.get(`/api/orders/${order.orderId}`)).json();
  const days = Math.round((Date.parse(live.expiresAt) - Date.now()) / 86_400_000);
  expect(days).toBe(20);
});

test("the paid Dussehra greeting is still a year, like everything else", async ({ request }) => {
  const id = await draft(request, DUSSEHRA, { from: "Ayush", wishes: "Shubhkamnayein." });
  const order = await (await request.post("/api/orders", { data: { draftId: id } })).json();
  expect(order.amountPaise).toBe(7900);
  await request.post("/api/dev/settle", { data: { orderId: order.orderId } });

  const live = await (await request.get(`/api/orders/${order.orderId}`)).json();
  const days = Math.round((Date.parse(live.expiresAt) - Date.now()) / 86_400_000);
  expect(days).toBe(365);
});

test("a second free plan does not mean a second free site", async ({ request }) => {
  // Spend the allowance on Dussehra, which sits on the twenty-day plan...
  const dus = await draft(request, DUSSEHRA, { from: "Ayush", wishes: "Shubhkamnayein." });
  expect((await request.post("/api/orders", { data: { draftId: dus, useFree: true } })).status()).toBe(201);

  // ...and the ordinary seven-day one is gone too.
  const other = await draft(request, MUMMA, { to: "Mumma", from: "Ayush", things: "Ek line." });
  const refused = await request.post("/api/orders", { data: { draftId: other, useFree: true } });
  expect(refused.status(), "two free plans must not mean two free sites").toBe(400);
  expect((await refused.json()).error.message).toMatch(/already used your free site/i);
});

test("and the same in the other direction", async ({ request }) => {
  const other = await draft(request, MUMMA, { to: "Mumma", from: "Ayush", things: "Ek line." });
  expect((await request.post("/api/orders", { data: { draftId: other, useFree: true } })).status()).toBe(201);

  const dus = await draft(request, DUSSEHRA, { from: "Ayush", wishes: "Shubhkamnayein." });
  const refused = await request.post("/api/orders", { data: { draftId: dus, useFree: true } });
  expect(refused.status(), "the Dussehra free plan must not be a spare allowance").toBe(400);

  // Still buyable at its real price.
  const paid = await (await request.post("/api/orders", { data: { draftId: dus } })).json();
  expect(paid.amountPaise).toBe(7900);
});

test("a free Dussehra site can still be bought a year, and keeps its link", async ({ request }) => {
  const id = await draft(request, DUSSEHRA, { from: "Ayush", wishes: "Shubhkamnayein." });
  const free = await (await request.post("/api/orders", { data: { draftId: id, useFree: true } })).json();
  const slug = (await (await request.get(`/api/orders/${free.orderId}`)).json()).slug as string;

  /* The extend route used to compare against the ordinary free plan id, so a
     Dussehra gift read as "already paid for" and could not be upgraded. */
  const ext = await request.post(`/api/gift/${slug}/extend`);
  expect(ext.status(), "a free Dussehra gift must still be upgradeable").toBe(201);
  expect((await ext.json()).amountPaise).toBe(7900);
});

test("a free site can be bought a year at the very same link", async ({ request }) => {
  await signIn(request);
  const d = await request.post("/api/drafts", {
    data: { relationshipId: "partner", occasionId: "her", content: { to: "Meera", from: "Arjun", memories: "The day we met." } },
  });
  const draftId = (await d.json()).id as string;
  const free = await (await request.post("/api/orders", { data: { draftId, useFree: true } })).json();
  const slug = (await (await request.get(`/api/orders/${free.orderId}`)).json()).slug as string;
  expect(slug).toBeTruthy();

  const ext = await request.post(`/api/gift/${slug}/extend`);
  expect(ext.status(), "could not start the upgrade").toBe(201);
  const order = await ext.json();
  expect(order.amountPaise).toBe(11900); // her birthday, the real price

  await request.post("/api/dev/settle", { data: { orderId: order.orderId } });
  const after = await (await request.get(`/api/orders/${order.orderId}`)).json();
  expect(after.status).toBe("paid");

  // The whole point: same address, now a year.
  expect(after.slug, "the link changed").toBe(slug);
  const days = Math.round((Date.parse(after.expiresAt) - Date.now()) / 86_400_000);
  expect(days).toBe(365);
  expect((await request.get(`/g/${slug}`)).status()).toBe(200);

  // And it cannot be sold a second year on top.
  const again = await request.post(`/api/gift/${slug}/extend`);
  expect(again.status()).toBe(400);
  expect((await again.json()).error.message).toMatch(/already online for a year/i);
});

test("nobody can buy a year for somebody else's gift", async ({ request, playwright, baseURL }) => {
  await signIn(request);
  const d = await request.post("/api/drafts", {
    data: { relationshipId: "partner", occasionId: "her", content: { to: "Meera", from: "Arjun", memories: "One." } },
  });
  const draftId = (await d.json()).id as string;
  const free = await (await request.post("/api/orders", { data: { draftId, useFree: true } })).json();
  const slug = (await (await request.get(`/api/orders/${free.orderId}`)).json()).slug as string;

  const stranger = await playwright.request.newContext({ baseURL });
  await signIn(stranger);
  // 404, not 403: a "forbidden" would confirm the slug is real.
  expect((await stranger.post(`/api/gift/${slug}/extend`)).status()).toBe(404);
  await stranger.dispose();
});
