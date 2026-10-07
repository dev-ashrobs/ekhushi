import { expect, test, type APIRequestContext } from "@playwright/test";
import { freshEmail, signIn } from "./_signin";

/**
 * A staff account is the one used to build this site rather than buy from it.
 * It gets exactly two things an ordinary account does not:
 *
 *   - it publishes free without spending the one-site allowance
 *   - it can download a copy of a gift IT OWNS
 *
 * It gets nothing else, and that is most of what these tests are for. The
 * interesting cases here are the refusals, because the feature is a hole
 * punched in the paywall and the question is how wide the hole is.
 *
 * STAFF_EMAILS and ADMIN_EMAILS are set to different addresses in
 * playwright.config.ts on purpose.
 */
const STAFF = "staff@example.in";
const ADMIN = "boss@example.in";
/* A second admin address, used only by the two cap tests below. boss@ is
   shared with invoice.spec.ts and has usually spent its free site by the
   time this file runs, which would make "the first one is free" fail for a
   reason that has nothing to do with what is being tested. */
const FRESH_ADMIN = "fresh-admin@example.in";

const AISE_HI = { relationshipId: "surprise", occasionId: "direct" };

async function publishFree(request: APIRequestContext, to: string) {
  const d = await request.post("/api/drafts", {
    data: { ...AISE_HI, content: { to, from: "Ayush", notes: "Ek test." } },
  });
  expect(d.status()).toBe(201);
  const draftId = (await d.json()).id as string;
  return { res: await request.post("/api/orders", { data: { draftId, useFree: true } }) };
}

test("a staff account publishes free over and over", async ({ request }) => {
  await signIn(request, STAFF);

  for (const name of ["Pehla", "Doosra", "Teesra", "Chautha"]) {
    const { res } = await publishFree(request, name);
    expect(res.status(), `free gift for ${name}`).toBe(201);
    const body = await res.json();
    expect(body.amountPaise).toBe(0);
    expect(body.status).toBe("paid");
    // Still a zero-rupee row with no invoice number, exactly like any other
    // free gift — so none of this can reach the invoice series.
    expect(body.invoiceNo ?? null).toBeNull();
  }
});

test("an ordinary account is still stopped at one, and told the price", async ({ request }) => {
  await signIn(request);

  expect((await publishFree(request, "Pehla")).res.status()).toBe(201);

  const second = (await publishFree(request, "Doosra")).res;
  expect(second.status()).toBe(400);
  expect(await second.text()).toContain("already used your free site");
});

test("staff can download a copy of their own gift", async ({ request }) => {
  await signIn(request, STAFF);
  const { res } = await publishFree(request, "Mera apna");
  expect(res.status()).toBe(201);
  const slug = (await res.json()).slug as string;

  const zip = await request.get(`/api/gift/${slug}/archive`);
  expect(zip.status()).toBe(200);
  expect(zip.headers()["content-type"]).toContain("zip");
  expect(zip.headers()["content-disposition"]).toContain("attachment");

  // A real zip, not an error page with the wrong content type: PK\x03\x04.
  const bytes = await zip.body();
  expect(bytes.length).toBeGreaterThan(2000);
  expect(bytes.subarray(0, 4).toString("latin1")).toBe("PK\u0003\u0004");
});

/* ---- and now everything it must NOT do ---------------------------------- */

test("staff cannot download somebody else's gift", async ({ request }) => {
  // A customer publishes something.
  await signIn(request, freshEmail());
  const { res } = await publishFree(request, "Kisi aur ka");
  expect(res.status()).toBe(201);
  const slug = (await res.json()).slug as string;

  // The staff account knows the link — gift links are not secret — and is
  // still refused the download. The zip carries whatever the customer wrote.
  await signIn(request, STAFF);
  expect((await request.get(`/g/${slug}`)).status(), "can still read it").toBe(200);
  expect((await request.get(`/api/gift/${slug}/archive`)).status()).toBe(403);
});

test("an ordinary account cannot download even its own gift", async ({ request }) => {
  await signIn(request);
  const { res } = await publishFree(request, "Mera");
  const slug = (await res.json()).slug as string;

  // Owning it is not the thing that unlocks this; being staff is.
  expect((await request.get(`/api/gift/${slug}/archive`)).status()).toBe(403);
});

test("a signed-out stranger with the link cannot download it", async ({ request, browser }) => {
  await signIn(request, STAFF);
  const { res } = await publishFree(request, "Anjaan");
  const slug = (await res.json()).slug as string;

  const clean = await browser.newContext();
  expect((await clean.request.get(`/api/gift/${slug}/archive`)).status()).toBe(403);
  await clean.close();
});

test("staff is not admin: a download link, but no invoice numbers", async ({ page }) => {
  /* page.request, not the standalone `request` fixture: they are separate
     cookie jars, so signing in on one leaves the browser signed out and
     every assertion below passes against an empty page. */
  await signIn(page.request, STAFF);

  const { res } = await publishFree(page.request, "Mumma");
  expect(res.status()).toBe(201);
  const orderId = (await res.json()).orderId as string;

  const edit = await page.request.post("/api/admin/invoice", {
    data: { orderId, invoiceNo: "EK/2026-27/9999", reason: "trying it on" },
  });
  expect(edit.status(), "staff must not be able to renumber an invoice").toBe(403);

  await page.goto("/account");
  // .first(): this account is shared by the tests above, so by now it owns
  // several gifts and each one carries its own link.
  await expect(page.getByRole("link", { name: /Download a copy/ }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Invoice numbers/ })).toHaveCount(0);
  /* The admin page answers 200 with "Not found" by design — it gives the
     same reply whether or not the address is real. What matters is that no
     order reaches a staff account, so check the body, not the status. */
  await page.goto("/admin/orders");
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
  await expect(page.getByText(/EK\/\d{4}-\d{2}\//)).toHaveCount(0);
});

test("an ordinary customer is offered no download link at all", async ({ page }) => {
  await signIn(page.request, freshEmail());
  const { res } = await publishFree(page.request, "Neha");
  expect(res.status()).toBe(201);

  await page.goto("/account");
  await expect(page.getByRole("link", { name: /Open the gift/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Download a copy/ })).toHaveCount(0);
});

test("an admin is NOT staff: being able to fix invoices does not buy free sites", async ({ request }) => {
  /* The two lists are independent in both directions. This used to be the
     other way round — an admin inherited staff — and it meant unlimited free
     sites quietly belonged to every address in either list. Unlimited free
     is worth real money, so exactly one thing grants it.

     Asserted on the flag the server returns rather than inferred from how
     many gifts the account happens to have: these addresses are shared with
     the rest of the suite and their history is not something a single test
     can rely on. */
  const admin = await signIn(request, ADMIN);
  expect(admin.isAdmin, "ADMIN_EMAILS should make this an admin").toBe(true);
  expect(admin.isStaff, "an admin must not inherit staff").toBe(false);

  const staff = await signIn(request, STAFF);
  expect(staff.isStaff).toBe(true);
  expect(staff.isAdmin, "staff must not inherit admin").toBe(false);

  const customer = await signIn(request, freshEmail());
  expect(customer.isAdmin).toBe(false);
  expect(customer.isStaff).toBe(false);
});

test("only the listed staff address publishes free without limit", async ({ request }) => {
  /* The point of the whole feature, stated as one test: whatever these
     accounts have published before, one more free site is refused — except
     for the address in STAFF_EMAILS, which is never refused.

     Written to be indifferent to the account's history. The first publish
     may be allowed or refused depending on what ran earlier; what must hold
     is that a non-staff account cannot keep going. */
  for (const who of [FRESH_ADMIN, ADMIN, freshEmail()]) {
    await signIn(request, who);
    await publishFree(request, "Pehla");
    const again = (await publishFree(request, "Doosra")).res;
    expect(again.status(), `${who} must be capped`).toBe(400);
    expect(await again.text()).toContain("already used your free site");
  }

  await signIn(request, STAFF);
  for (const name of ["Ek", "Do", "Teen"]) {
    expect((await publishFree(request, name)).res.status(), "staff is not capped").toBe(201);
  }
});
