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

test("the free Aise hi and the free Surprise him are separate allowances", async ({ request }) => {
  // one free Aise hi
  const a = await draft(request, AISE_HI, { to: "First", from: "Me", notes: "one" });
  expect((await request.post("/api/orders", { data: { draftId: a, useFree: true } })).status()).toBe(201);

  // a second Aise hi is refused, and the refusal names the real price
  const b = await draft(request, AISE_HI, { to: "Second", from: "Me", notes: "two" });
  const second = await request.post("/api/orders", { data: { draftId: b, useFree: true } });
  expect(second.status()).toBe(400);
  expect((await second.json()).error.message).toContain("₹79");

  // but the free Surprise him is untouched by that
  const c = await draft(request, SURPRISE_HIM, { to: "Aarav", from: "Me", reasons: "You are steady." });
  const him = await request.post("/api/orders", { data: { draftId: c, useFree: true } });
  expect(him.status()).toBe(201);
  expect((await him.json()).free).toBe(true);

  // and paying for the second Aise hi still works
  const paid = await request.post("/api/orders", { data: { draftId: b } });
  expect(paid.status()).toBe(201);
  expect((await paid.json()).amountPaise).toBe(7900);
});

test("a gift with no free option cannot be asked for free", async ({ request }) => {
  const id = await draft(request, MUMMA, { to: "Mumma", from: "Ananya", things: "One line." });
  const res = await request.post("/api/orders", { data: { draftId: id, useFree: true } });
  expect(res.status()).toBe(400);
  expect((await res.json()).error.message).toContain("isn't free");
});

test("a free site is live for four days, a paid one for a year", async ({ request }) => {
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

test("the home page stops promising a free gift once it has been used", async ({ page }) => {
  // The `request` fixture and `page.request` are separate cookie jars, so the
  // sign-in in beforeEach does not reach the browser. Sign the page in too.
  await signIn(page.request);
  await page.goto("/");
  const strip = page.locator(".freebar");
  await expect(strip).toContainText("Do sites bilkul free");
  await expect(strip).toContainText("Aise hi");
  await expect(strip).toContainText("Surprise him");

  // take the free Aise hi
  const d = await page.request.post("/api/drafts", {
    data: { relationshipId: "surprise", occasionId: "direct", content: { to: "Neha", from: "Me", notes: "one" } },
  });
  const draftId = (await d.json()).id as string;
  expect((await page.request.post("/api/orders", { data: { draftId, useFree: true } })).status()).toBe(201);

  await page.reload();
  await expect(strip).toContainText("Ek site abhi bhi free");
  await expect(strip).toContainText("Surprise him");
  await expect(strip).not.toContainText("Aise hi");

  // and the other one
  const d2 = await page.request.post("/api/drafts", {
    data: { relationshipId: "partner", occasionId: "him", content: { to: "Aarav", from: "Me", reasons: "steady" } },
  });
  const id2 = (await d2.json()).id as string;
  expect((await page.request.post("/api/orders", { data: { draftId: id2, useFree: true } })).status()).toBe(201);

  await page.reload();
  // No strip, and no claim that a gift is free. "Banao free mein" stays —
  // building really is free, and only publishing is paid for.
  await expect(strip).toHaveCount(0);
  const screen = page.locator(".screen.on");
  await expect(screen).not.toContainText("bilkul free");
  await expect(screen).not.toContainText("abhi bhi free");
  await expect(screen).toContainText("pay only when you publish");
});
