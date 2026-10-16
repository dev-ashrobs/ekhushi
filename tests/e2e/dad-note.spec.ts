import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { signIn } from "./_signin";

/**
 * Papa's birthday, rebuilt as one page, and the box on it that writes back.
 *
 * Two things are being protected here. The first is the layout: this design
 * used to be four screens with Back buttons, and the whole point of the
 * rewrite is that everything — photo, powers, card, cake, thank-you — is
 * reachable by scrolling. A regression there looks like a page that still
 * works, section by section, which is exactly why it needs a test.
 *
 * The second is the note box. It is the only place in this app where somebody
 * with no account can write to the database, so every limit on it is checked
 * from the outside, the way an abuser would meet it.
 *
 * Everything signs in through `page.request` rather than the `request`
 * fixture: they are separate cookie jars, and a gift published in one is a
 * gift the other's /account cannot see.
 */

async function publishDad(api: APIRequestContext) {
  const draft = await (
    await api.post("/api/drafts", {
      data: {
        relationshipId: "parents",
        occasionId: "dad",
        content: {
          to: "Papa",
          from: "Ananya",
          powers: "Anything that breaks, he stares at it and it works.\nNever once late.",
        },
      },
    })
  ).json();
  const order = await (await api.post("/api/orders", { data: { draftId: draft.id } })).json();
  await api.post("/api/dev/settle", { data: { orderId: order.orderId } });
  const paid = await (await api.get(`/api/orders/${order.orderId}`)).json();
  expect(paid.status, "the gift was published").toBe("paid");
  return paid.slug as string;
}

/**
 * A client address nobody else in this run is using.
 *
 * Every test in this file has to carry one, because the per-address limit on
 * notes is real and the limiter's counters live in Postgres — they outlast the
 * test run. Without this, each test spends the *same* address's eight-an-hour
 * allowance, the fourth test of the file gets a 429 that has nothing to do
 * with what it is checking, and running the file twice in an hour fails
 * differently from running it once.
 *
 * 198.18.0.0/15 is reserved for benchmarking, so it can never collide with a
 * real client's bucket in a shared database.
 */
function freshAddress(): string {
  return `198.18.${Math.floor(Math.random() * 254)}.${1 + Math.floor(Math.random() * 254)}`;
}

/**
 * Post a note the way the page's own form does: same origin, JSON body.
 *
 * `from` sets x-forwarded-for, which is what the limiter reads as the client
 * address. Spoofable here because there is no proxy in front of a local dev
 * server; in production Vercel overwrites the first entry, which is the
 * assumption the limiter is written against. It is also the only way to test
 * the per-gift cap separately from the per-address one, since every browser
 * in this run really does share one address.
 */
function postNote(page: Page, slug: string, data: Record<string, unknown>, from = freshAddress()) {
  return page.request.post(`/api/gift/${slug}/note`, {
    data,
    headers: { origin: new URL(page.url()).origin, "x-forwarded-for": from },
  });
}

/**
 * The person who opens the gift: their own browser, no account, only the
 * link — and their own address, for the reason above.
 */
function strangerContext(browser: import("@playwright/test").Browser) {
  return browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": freshAddress() } });
}

test("every section of Papa's gift is on one page, with no Back buttons", async ({ page }) => {
  await signIn(page.request);
  const slug = await publishDad(page.request);
  await page.goto(`/g/${slug}`);

  /* All six present and visible at once. `toBeVisible` and not a hash check:
     the old build hid five of these with `display: none` and swapped them on
     a click, and that is the thing that must not come back. */
  for (const id of ["cover", "powers", "card", "cake", "thanks", "real"]) {
    await expect(page.locator(`#scene-${id}`), `#scene-${id} is on the page`).toBeVisible();
  }

  // the words they typed, on the same page as the cake and the note box
  await expect(page.locator("#scene-powers")).toContainText("he stares at it");
  await expect(page.locator("#scene-cover")).toContainText("Papa");

  // nothing goes backwards on a page that scrolls
  await expect(page.getByRole("button", { name: /^←/ })).toHaveCount(0);
});

test("the cake cuts once and stays cut", async ({ page }) => {
  await signIn(page.request);
  const slug = await publishDad(page.request);
  await page.goto(`/g/${slug}`);

  const art = page.locator("#cakeArt");
  await expect(art).not.toHaveClass(/\bcut\b/);

  const btn = page.locator("#cakeBtn");
  await expect(btn).toBeEnabled();
  await btn.click();

  // the class is what the drawing and the voice line both watch for
  await expect(art).toHaveClass(/\bcut\b/);

  /* Cut once, and then there is nothing left to press. The line underneath
     appears with it — a `[hidden]` paragraph with no `display` rule of its
     own, which is the only reason clearing the attribute shows it. */
  await expect(btn).toBeDisabled();
  await expect(btn).toHaveText(/Cut/);
  await expect(page.locator("#cakeDone")).toBeVisible();
  await expect(page.locator("#cakeDone")).toContainText("Papa");
});

test("a thank-you typed on the gift reaches the sender's account page", async ({ page, browser }) => {
  await signIn(page.request);
  const slug = await publishDad(page.request);

  const theirs = await strangerContext(browser);
  const open = await theirs.newPage();
  await open.goto(`/g/${slug}`);
  await open.locator("#thanksBody").fill("Beta, bahut accha laga. Thank you.");
  await open.locator("#thanksName").fill("Papa");
  await open.locator("#thanksForm button[type=submit]").click();
  /* The form empties itself and says so, which is also what stops the same
     person sending the same thing four times. Asserting on `.thanksdone`
     rather than the status line is deliberate: the status line is where a
     refusal goes, and it is removed along with the form on success. */
  await expect(open.locator(".thanksdone")).toContainText(/Pahunch gaya|Ananya/);
  await expect(open.locator("#thanksBody")).toHaveCount(0);
  await theirs.close();

  await page.goto("/account");
  await expect(page.locator(".notecard p")).toContainText("Beta, bahut accha laga.");
  await expect(page.locator(".notecard footer")).toContainText("Papa");
  await expect(page.locator("main")).toContainText("message back");
});

test("an unsigned note still arrives, and says so rather than inventing a name", async ({
  page,
  browser,
}) => {
  await signIn(page.request);
  const slug = await publishDad(page.request);

  const theirs = await strangerContext(browser);
  const open = await theirs.newPage();
  await open.goto(`/g/${slug}`);

  /* An empty box sends nothing and does not navigate. `novalidate` is on the
     form, so the browser will not catch this — the handler has to. */
  await open.locator("#thanksForm button[type=submit]").click();
  await expect(open.locator("#thanksForm")).toBeVisible();
  expect(new URL(open.url()).search, "no native form submission").toBe("");

  await open.locator("#thanksBody").fill("Thank you beta.");
  await open.locator("#thanksForm button[type=submit]").click();
  await expect(open.locator(".thanksdone")).toContainText(/Pahunch gaya|Ananya/);
  await theirs.close();

  await page.goto("/account");
  await expect(page.locator(".notecard footer")).toContainText("Naam nahi likha");
});

test("the sender can remove a note, and a stranger cannot", async ({ page, browser }) => {
  await signIn(page.request);
  const slug = await publishDad(page.request);

  await page.goto(`/g/${slug}`);
  expect((await postNote(page, slug, { body: "something unkind", name: "nobody" })).status()).toBe(201);

  // a stranger holding the same link cannot take anything down
  const theirs = await strangerContext(browser);
  const strangerDelete = await theirs.request.delete(`/api/gift/${slug}/note`, {
    data: { id: "00000000-0000-4000-8000-000000000000" },
    headers: { origin: new URL(page.url()).origin },
  });
  expect(strangerDelete.status(), "no account, no removal").toBe(404);
  await theirs.close();

  // the owner can, with the button on their own page
  await page.goto("/account");
  await expect(page.locator(".notecard")).toContainText("something unkind");
  await page.locator(".notedel").first().click();
  await expect(page.locator(".notecard")).toHaveCount(0);

  // and it is still gone after a reload, not only in this browser's head
  await page.reload();
  await expect(page.locator(".notecard")).toHaveCount(0);
});

test("the note box refuses an empty note, a long one, and a gift that is not live", async ({ page }) => {
  await signIn(page.request);
  const slug = await publishDad(page.request);
  await page.goto(`/g/${slug}`);

  expect((await postNote(page, slug, { body: "" })).status(), "empty").toBe(400);
  expect((await postNote(page, slug, { body: "   " })).status(), "whitespace only").toBe(400);
  expect((await postNote(page, slug, { body: "x".repeat(1201) })).status(), "too long").toBe(400);
  expect((await postNote(page, slug, { body: "ok", name: "n".repeat(61) })).status(), "name too long").toBe(400);
  expect((await postNote(page, "no-such-gift-slug", { body: "hello" })).status(), "no such gift").toBe(404);

  // a cross-site form post is refused before it reaches the database
  const crossSite = await page.request.post(`/api/gift/${slug}/note`, {
    data: { body: "from somewhere else" },
    headers: { origin: "https://evil.example" },
  });
  expect(crossSite.status(), "wrong origin").toBe(403);
});

test("a note is printed as text, never as markup", async ({ page }) => {
  await signIn(page.request);
  const slug = await publishDad(page.request);
  await page.goto(`/g/${slug}`);

  const payload = '<img src=x onerror="window.__xss=1"> <b>bold</b>';
  expect((await postNote(page, slug, { body: payload })).status()).toBe(201);

  await page.goto("/account");
  await expect(page.locator(".notecard p")).toContainText("<b>bold</b>");
  // no element was created from it, and nothing ran
  expect(await page.locator(".notecard img").count()).toBe(0);
  expect(await page.locator(".notecard b").count()).toBe(0);
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
});

test("one address is cut off long before it can bury anybody", async ({ page }) => {
  await signIn(page.request);
  const slug = await publishDad(page.request);
  await page.goto(`/g/${slug}`);

  /* The per-address bucket: eight an hour by default. One address, held for
     all twelve posts — and drawn from the same 64k space as every other
     test here rather than from 200, because these counters live in Postgres
     and outlast the run. Picking from 200 meant a later run eventually
     reused an address that had already spent its allowance, and the test
     failed on a limit that was working correctly. */
  const ip = freshAddress();
  const statuses: number[] = [];
  for (let i = 0; i < 12; i++) {
    statuses.push((await postNote(page, slug, { body: `note ${i}` }, ip)).status());
  }
  expect(statuses.filter((s) => s === 201).length, "a few got through").toBeGreaterThan(0);
  expect(statuses.filter((s) => s === 201).length, "and not all twelve").toBeLessThan(12);
  expect(statuses.at(-1), "and then it stopped").toBe(429);

  // somebody else on another network is unaffected
  expect((await postNote(page, slug, { body: "someone else" }, "198.51.100.7")).status()).toBe(201);
});

test("one gift stops taking notes after a dozen in an hour, whoever is sending them", async ({ page }) => {
  await signIn(page.request);
  const slug = await publishDad(page.request);
  await page.goto(`/g/${slug}`);

  /* The second cap, which is the one that matters when a link is passed round
     a group chat: a fresh address every time, so the per-address bucket never
     trips and only the per-gift count can stop this. */
  const statuses: number[] = [];
  for (let i = 0; i < 16; i++) {
    statuses.push((await postNote(page, slug, { body: `note ${i}` }, `192.0.2.${10 + i}`)).status());
  }
  expect(statuses.filter((s) => s === 201).length, "the cap, not the address").toBe(12);
  expect(statuses.at(-1)).toBe(429);

  // the gift next door still works — the cap is per gift, not global
  const other = await publishDad(page.request);
  expect((await postNote(page, other, { body: "hello" }, "192.0.2.99")).status()).toBe(201);
});
