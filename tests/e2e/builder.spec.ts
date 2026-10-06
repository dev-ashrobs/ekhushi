import { expect, test } from "@playwright/test";
import { signIn } from "./_signin";

test("a person can build and publish a gift from the first screen", async ({ page }) => {
  // page.request shares this context's cookie jar, so the page is signed in too.
  await signIn(page.request);
  await page.goto("/");

  // the price is stated before any effort is asked for
  await expect(page.locator("body")).toContainText("Sites start at");

  await page.getByRole("button", { name: /Partner/ }).click();
  await page.getByRole("button", { name: /Surprise her/ }).click();

  const cta = page.getByRole("button", { name: /Naam likho|Aage chalo/ });
  await expect(cta).toBeDisabled();

  await page.locator("#f_to").fill("Meera");
  await page.locator("#f_from").fill("Arjun");
  await expect(page.locator(".preview-title")).toContainText("Meera ke liye");
  await expect(cta).toBeEnabled();
  await cta.click();

  // the blank box is the enemy: tapping a starter fills the field
  const starter = page.locator(".starter").first();
  const starterText = (await starter.innerText()).replace(/^\+\s*/, "");
  await starter.click();
  await expect(page.locator("#f_memories")).toHaveValue(new RegExp(starterText.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

  await page.getByRole("button", { name: /Bana do/ }).click();

  /* Checkout offers the free week or the year. The price is still decided
     by the gift and not chosen — her birthday is ₹119 whichever way — so
     this takes the paid one and checks the bill agrees. */
  await expect(page.locator(".plan")).toHaveCount(2);
  await page.locator(".plan", { hasText: "Publish it" }).click();
  await expect(page.locator(".bill-total")).toContainText("₹119.00");
  const payBtn = page.getByRole("button", { name: /Pay ₹119\.00 securely/ });
  await expect(payBtn).toBeEnabled();

  // refusing without consent explains itself and moves focus to the fix
  await payBtn.click();
  await expect(page.locator("p.err")).toContainText("tick the box");
  await expect(page.locator("#agree")).toBeFocused();

  await page.locator("#agree").check();
  await payBtn.click();

  await expect(page.locator(".party-name")).toContainText("Meera", { timeout: 30_000 });
  await expect(page.locator(".receipt")).toContainText("EK/");

  const link = await page.locator(".linkbox code").innerText();
  expect(link).toMatch(/\/g\/[0-9A-Za-z]{20,}$/);

  await page.goto(new URL(link).pathname);
  await expect(page.locator("body")).toContainText("Meera");
});

test("a gift with a free option offers exactly two choices, and only two", async ({ page }) => {
  // signed in, so the dock shows the price rather than the sign-in prompt
  await signIn(page.request);
  await page.goto("/");
  await page.getByRole("button", { name: /Aise hi/ }).click();
  await page.locator("#f_to").fill("Neha");
  await page.getByRole("button", { name: /Aage chalo/ }).click();
  await page.getByRole("button", { name: /Bana do/ }).click();

  // Aise hi: free for four days, or ₹79 for a year. Nothing else.
  await expect(page.locator(".plan")).toHaveCount(2);
  await expect(page.locator(".plan-price").first()).toContainText("Free");
  await expect(page.locator(".plan-price").nth(1)).toContainText("₹79");

  await page.locator(".plan").nth(1).click();
  await expect(page.locator(".bill-total")).toContainText("₹79.00");
  await expect(page.getByRole("button", { name: /Pay ₹79\.00/ })).toBeVisible();

  await page.locator(".plan").first().click();
  await expect(page.locator(".bill-total")).toContainText("Free");
  await expect(page.getByRole("button", { name: /Free mein bana do/ })).toBeVisible();
});

test("every gift now offers the free week beside its real price", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Parents/ }).click();
  await page.getByRole("button", { name: /Mumma's birthday/ }).click();
  await page.locator("#f_to").fill("Mumma");
  await page.getByRole("button", { name: /Aage chalo/ }).click();
  await page.getByRole("button", { name: /Bana do/ }).click();

  // Two choices now, on every gift: the free week, or the year it really
  // costs. Mumma's birthday used to be the example of a gift with neither.
  await expect(page.locator(".plan")).toHaveCount(2);
  await expect(page.locator(".screen.on")).toContainText("₹119");
  // and nothing offers a lock any more
  await expect(page.locator("#f_lock")).toHaveCount(0);
});

test("reading the Terms from checkout does not tick the consent box", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Aise hi/ }).click();
  await page.locator("#f_to").fill("Test");
  await page.getByRole("button", { name: /Aage chalo/ }).click();
  await page.getByRole("button", { name: /Bana do/ }).click();

  const [tab] = await Promise.all([
    page.context().waitForEvent("page"),
    page.getByRole("link", { name: /Read Terms/ }).click(),
  ]);
  await tab.waitForLoadState();
  await expect(tab.locator("h1")).toContainText("Terms");
  await tab.close();

  // reading the policy cost neither the consent state nor the place in checkout
  await expect(page.locator("#agree")).not.toBeChecked();
  await expect(page.locator(".bill-total")).toBeVisible();
});

test("leaving for a policy page and coming back keeps your place", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Aise hi/ }).click();
  await page.locator("#f_to").fill("Kabir");
  await page.getByRole("button", { name: /Aage chalo/ }).click();
  await page.getByRole("button", { name: /Bana do/ }).click();
  await expect(page.locator(".bill-total")).toBeVisible();

  // a full navigation away and back — the case a new tab does not cover
  await page.getByRole("link", { name: "Pricing" }).click();
  await expect(page.locator("h1")).toContainText("Pricing");
  await page.goBack();

  await expect(page.locator(".bill-total")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("#f_to")).toHaveCount(0);
});

test("the glimpse shows what they have actually written", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Partner/ }).click();
  await page.getByRole("button", { name: /Surprise her/ }).click();

  await page.locator("#f_to").fill("Meera");
  await page.locator("#f_from").fill("Arjun");

  // It no longer calls itself a preview, because it is not one: people went
  // looking for their whole gift in this box and reported it as broken.
  await expect(page.locator(".preview-top")).not.toContainText(/live preview/i);
  await expect(page.locator(".preview-title")).toContainText("Meera ke liye");
  await expect(page.locator(".preview-foot")).toContainText(/publish/i);

  await page.getByRole("button", { name: /Aage chalo/ }).click();
  await page.locator("#f_memories").fill("The day we met.\nThat trip to Goa.\nYour terrible chai.\nOne line too many.");

  // The lines they wrote appear, not a colour swatch and two names.
  const glimpse = page.locator(".preview-lines");
  await expect(glimpse).toContainText("The day we met.");
  await expect(glimpse).toContainText("Your terrible chai.");
  // Three, then an honest count of the rest, so a long list cannot run away
  // with the card.
  await expect(glimpse).toContainText("+ 1 more");
  await expect(glimpse).not.toContainText("One line too many.");
});
