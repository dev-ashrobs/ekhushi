import { expect, test, type APIRequestContext } from "@playwright/test";
import { freshEmail, signIn } from "./_signin";

const ADMIN = "boss@example.in"; // matches ADMIN_EMAILS in playwright.config.ts

async function paidOrder(request: APIRequestContext) {
  const d = await request.post("/api/drafts", {
    data: { relationshipId: "parents", occasionId: "mum", content: { to: "Mumma", from: "Me", things: "One." } },
  });
  const draftId = (await d.json()).id as string;
  const order = await (await request.post("/api/orders", { data: { draftId } })).json();
  await request.post("/api/dev/settle", { data: { orderId: order.orderId } });
  const paid = await (await request.get(`/api/orders/${order.orderId}`)).json();
  expect(paid.invoiceNo).toBeTruthy();
  return { ref: order.ref as string, invoiceNo: paid.invoiceNo as string };
}

test("an invoice number is issued automatically and looks like a GST series", async ({ request }) => {
  await signIn(request);
  const { invoiceNo } = await paidOrder(request);
  expect(invoiceNo).toMatch(/^EK\/\d{4}-\d{2}\/\d{5}$/);
});

test("an ordinary customer cannot see or change invoice numbers", async ({ page }) => {
  await signIn(page.request);
  const { ref } = await paidOrder(page.request);

  await page.goto("/admin/orders");
  await expect(page.locator("h1")).toContainText("Not found");
  await expect(page.locator("body")).not.toContainText(ref);

  const refused = await page.request.post("/api/admin/invoice", {
    data: { ref, invoiceNo: "EK/2026-27/99999", reason: "trying it on" },
  });
  expect(refused.status()).toBe(403);
});

test("a signed-out request cannot change one either", async ({ request }) => {
  const refused = await request.post("/api/admin/invoice", {
    data: { ref: "EK-000000", invoiceNo: "X", reason: "trying it on" },
  });
  expect(refused.status()).toBe(401);
});

test("an admin changes a number, and the change is recorded against their name", async ({ page }) => {
  await signIn(page.request, ADMIN);
  const { ref, invoiceNo } = await paidOrder(page.request);
  const wanted = `EKH/26-27/${Date.now().toString().slice(-6)}`;

  await page.goto("/admin/orders");
  await expect(page.locator(".giftrow").first()).toContainText(ref);

  const row = page.locator(".giftrow").filter({ hasText: ref });
  await row.locator("input").first().fill(wanted);
  await row.locator('input[placeholder="Why it is changing"]').fill("CA asked for the book series");
  await row.getByRole("button", { name: "Change" }).click();

  await expect(page.locator(".changelog").first()).toContainText(invoiceNo);
  await expect(page.locator(".changelog").first()).toContainText(wanted);
  await expect(page.locator(".changelog").first()).toContainText(ADMIN);
  await expect(page.locator(".changelog").first()).toContainText("CA asked for the book series");

  // and the corrected number is what shows on the account page. This admin
  // has published several gifts across the suite, so scope to the one row.
  await page.goto("/account");
  await expect(page.locator(".giftrow").filter({ hasText: wanted })).toHaveCount(1);
});

test("two orders cannot end up with the same invoice number", async ({ request }) => {
  await signIn(request, ADMIN);
  const a = await paidOrder(request);
  const b = await paidOrder(request);

  const clash = await request.post("/api/admin/invoice", {
    data: { ref: b.ref, invoiceNo: a.invoiceNo, reason: "should be refused" },
  });
  expect(clash.status()).toBe(409);
  expect((await clash.json()).error.message).toContain("already on another order");

  // and b keeps the number it had
  const after = await request.post("/api/admin/invoice", {
    data: { ref: b.ref, invoiceNo: b.invoiceNo, reason: "no change" },
  });
  expect(after.status()).toBe(200);
  expect((await after.json()).unchanged).toBe(true);
});

test("a change needs a reason", async ({ request }) => {
  await signIn(request, ADMIN);
  const { ref } = await paidOrder(request);
  const noReason = await request.post("/api/admin/invoice", {
    data: { ref, invoiceNo: "EK/2026-27/00777", reason: "" },
  });
  expect(noReason.status()).toBe(400);
});

test("an unknown order and an unpaid one are both refused", async ({ request }) => {
  await signIn(request, ADMIN);
  const unknown = await request.post("/api/admin/invoice", {
    data: { ref: "EK-999999", invoiceNo: "EK/2026-27/00888", reason: "typo hunting" },
  });
  expect(unknown.status()).toBe(404);

  const d = await request.post("/api/drafts", {
    data: { relationshipId: "parents", occasionId: "mum", content: { to: "Unpaid", from: "Me", things: "x" } },
  });
  const draftId = (await d.json()).id as string;
  const pending = await (await request.post("/api/orders", { data: { draftId } })).json();
  const notPaid = await request.post("/api/admin/invoice", {
    data: { ref: pending.ref, invoiceNo: "EK/2026-27/00889", reason: "too early" },
  });
  expect(notPaid.status()).toBe(400);
});

test("the admin link only appears on an admin's own account page", async ({ page }) => {
  await signIn(page.request, freshEmail());
  await page.goto("/account");
  await expect(page.getByRole("link", { name: /Invoice numbers/ })).toHaveCount(0);

  await signIn(page.request, ADMIN);
  await page.goto("/account");
  await expect(page.getByRole("link", { name: /Invoice numbers/ })).toBeVisible();
});
