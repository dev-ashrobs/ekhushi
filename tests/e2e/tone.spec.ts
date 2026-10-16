import { expect, test } from "@playwright/test";
import { signIn } from "./_signin";

/**
 * Two registers of starter suggestions, and who is offered them.
 *
 * Driven through the real screens, because the thing being checked is a
 * choice somebody makes with their thumb: that the plain lines are what
 * they meet, that the loose ones are one tap away, and that the designs
 * written to a parent never offer them at all.
 */

/**
 * Pick a design and walk forward to the screen that has the suggestions on
 * it. The builder pages its fields — the names come first and the long one
 * a step or two later — so this fills whatever text box is in the way and
 * presses on until the starters appear.
 */
async function openForm(
  page: import("@playwright/test").Page,
  rel: RegExp,
  occ: RegExp,
  viaStrip?: string,
) {
  await page.goto("/");

  /* The builder remembers where you were, so a second design in the same
     test lands back on the first one's form rather than the category list.
     Walk back out before choosing again. */
  for (let back = 0; back < 6; back++) {
    if (await page.locator(".choices").count()) break;
    const up = page.locator(".iconbtn").first();
    if (!(await up.count())) break;
    await up.click();
  }

  if (viaStrip) {
    await page.locator(`.festbar[data-festival="${viaStrip}"]`).click();
  } else {
    await page.getByRole("button", { name: rel }).click();
    await page.getByRole("button", { name: occ }).click();
  }

  for (let step = 0; step < 4; step++) {
    if (await page.locator(".starters").count()) return;
    const boxes = page.locator('.field input[type="text"]');
    for (let i = 0; i < (await boxes.count()); i++) {
      const box = boxes.nth(i);
      if (!(await box.inputValue())) await box.fill("Test");
    }
    const next = page.getByRole("button", { name: /Aage chalo/ });
    if (!(await next.count())) break;
    await next.click();
  }
  await expect(page.locator(".starters")).toBeVisible();
}

test("a friend's gift opens on the plain lines and keeps the loose ones one tap away", async ({
  page,
}) => {
  await signIn(page.request);
  await openForm(page, /Friends/, /Surprise him/);

  const starters = page.locator(".starters");
  await expect(starters).toBeVisible();

  // plain by default — nobody meets a register they did not ask for
  await expect(page.locator(".tone[aria-pressed='true']")).toHaveText("Seedha");
  await expect(starters).toContainText("You show up");

  await page.getByRole("button", { name: "Masti" }).click();
  await expect(starters).toContainText("bulana nahi padta");
  await expect(starters).not.toContainText("You show up");

  // and tapping one writes it into the box, same as the plain ones
  await page.locator(".starter").first().click();
  await expect(page.locator("textarea")).toHaveValue(/bulana nahi padta/);

  // back again, with what was already written left alone
  await page.getByRole("button", { name: "Seedha" }).click();
  await expect(starters).toContainText("You show up");
  await expect(page.locator("textarea")).toHaveValue(/bulana nahi padta/);
});

test("Papa's gift is never offered the loose register", async ({ page }) => {
  await signIn(page.request);
  await openForm(page, /Parents/, /Papa/);

  await expect(page.locator(".starters")).toBeVisible();
  await expect(page.locator(".starters")).toContainText("Anything that breaks");
  /* The decision this whole feature turns on. A page opened by somebody a
     generation up should not be written in this voice, and the sender
     cannot take it back once the link has gone. */
  await expect(page.locator(".tone")).toHaveCount(0);
});

test("bade bhaiya is not offered it, though he shares a form with chhota bhai", async ({ page }) => {
  /* The two differ only by `address` inside one shared field builder, which
     is exactly the place a change leaks across. Separate tests rather than
     one: the builder resumes where you left off, so a second design in the
     same test lands back on the first one's form. */
  await signIn(page.request);
  await openForm(page, /Siblings/, /Bade bhaiya/);
  await expect(page.locator(".starters")).toBeVisible();
  await expect(page.locator(".tone")).toHaveCount(0);
});

test("chhota bhai is", async ({ page }) => {
  await signIn(page.request);
  await openForm(page, /Siblings/, /Chhota bhai/);
  await expect(page.locator(".tone")).toHaveCount(2);
  await page.getByRole("button", { name: "Masti" }).click();
  await expect(page.locator(".starters")).toContainText("khidki tooti thi");
});

test("the festival greetings keep their own voice", async ({ page }) => {
  await signIn(page.request);
  await openForm(page, /Tyohar/, /Chhath/, "chhath");
  await expect(page.locator(".tone")).toHaveCount(0);
});
