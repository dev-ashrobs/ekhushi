import { expect, test } from "@playwright/test";
import { freshEmail, signIn } from "./_signin";

test("publishing is refused until you sign in, and nothing you wrote is lost", async ({ page }) => {
  await page.goto("/");

  // the corner button is an invitation, not initials
  await expect(page.locator(".avatar-out")).toBeVisible();
  await expect(page.locator(".avatar")).toHaveAttribute("aria-label", "Sign in");

  await page.getByRole("button", { name: /Aise hi/ }).click();
  await page.locator("#f_to").fill("Neha");
  await page.getByRole("button", { name: /Aage chalo/ }).click();
  await page.locator("#f_notes").fill("Bas tumhara naam lena tha.");
  await page.getByRole("button", { name: /Bana do/ }).click();

  // checkout says it before the button is pressed, not after
  await expect(page.locator(".signin-gate")).toContainText("sign in to publish");
  await expect(page.locator(".dock .btn")).toContainText("Sign in to publish");

  // the API refuses too, with a code the page can act on rather than an error
  const d = await page.request.post("/api/drafts", {
    data: { relationshipId: "surprise", occasionId: "direct", content: { to: "Neha", notes: "x" } },
  });
  const draftId = (await d.json()).id as string;
  const refused = await page.request.post("/api/orders", { data: { draftId, useFree: true } });
  expect(refused.status()).toBe(401);
  expect((await refused.json()).error.code).toBe("unauthorized");

  // sign in, come back, and they land back on checkout with the same gift —
  // not at the beginning, and not with an empty form
  await signIn(page.request);
  await page.reload();
  await expect(page.locator(".signin-gate")).toHaveCount(0);
  await expect(page.locator(".avatar")).not.toHaveClass(/avatar-out/);
  await expect(page.locator(".crumb")).toContainText("Aise hi");
  await expect(page.locator(".bill-total")).toBeVisible();
  await expect(page.locator(".dock .btn")).toContainText("Free mein bana do");
  // and the words they wrote are still on the draft
  await page.locator(".iconbtn").click(); // back to the form
  await expect(page.locator("#f_notes")).toHaveValue("Bas tumhara naam lena tha.");
});

test("the corner button carries your initials and opens your gifts", async ({ page }) => {
  await signIn(page.request);
  await page.goto("/");
  await expect(page.locator(".avatar")).toContainText("TP"); // Test Person
  await page.locator(".avatar").click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.locator("h1")).toContainText("Your gifts");
  await expect(page.locator("main")).toContainText("Nothing published yet");
});

test("a published gift appears on your account with its link and receipt", async ({ page }) => {
  await signIn(page.request);
  const d = await page.request.post("/api/drafts", {
    data: { relationshipId: "parents", occasionId: "mum", content: { to: "Mumma", from: "Me", things: "One line." } },
  });
  const draftId = (await d.json()).id as string;
  const order = await (await page.request.post("/api/orders", { data: { draftId } })).json();
  await page.request.post("/api/dev/settle", { data: { orderId: order.orderId } });

  await page.goto("/account");
  await expect(page.locator(".giftrow")).toHaveCount(1);
  await expect(page.locator(".giftrow")).toContainText("For Mumma");
  await expect(page.locator(".giftrow")).toContainText("₹119.00");
  await expect(page.locator(".giftrow")).toContainText("EK/");
});

test("work started before signing in becomes yours afterwards", async ({ page }) => {
  // build and publish a free gift anonymously... which is refused, so build
  // it, then sign in, then publish — and it must be attributed to the account
  await page.goto("/");
  const d = await page.request.post("/api/drafts", {
    data: { relationshipId: "surprise", occasionId: "direct", content: { to: "Anon", from: "Me", notes: "one" } },
  });
  const draftId = (await d.json()).id as string;

  await signIn(page.request);
  const order = await (await page.request.post("/api/orders", { data: { draftId, useFree: true } })).json();
  expect(order.free).toBe(true);

  await page.goto("/account");
  await expect(page.locator(".giftrow")).toContainText("For Anon");
});

test("signing out empties the corner and the account page", async ({ page }) => {
  await signIn(page.request);
  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".avatar-out")).toBeVisible();
});

test("the free allowance is now per account, not per browser", async ({ page }) => {
  const mine = freshEmail();
  await signIn(page.request, mine);

  const make = async () => {
    const d = await page.request.post("/api/drafts", {
      data: { relationshipId: "surprise", occasionId: "direct", content: { to: "X", from: "Me", notes: "one" } },
    });
    const id = (await d.json()).id as string;
    return page.request.post("/api/orders", { data: { draftId: id, useFree: true } });
  };

  expect((await make()).status()).toBe(201);
  const second = await make();
  expect(second.status()).toBe(400);
  expect((await second.json()).error.message).toContain("₹79");

  // clearing cookies used to reset it; signing back into the same account does not
  await page.context().clearCookies();
  await signIn(page.request, mine);
  const third = await make();
  expect(third.status()).toBe(400);
});
