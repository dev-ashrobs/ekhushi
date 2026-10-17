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
     by the gift and not chosen — her birthday is ₹49 whichever way — so
     this takes the paid one and checks the bill agrees. */
  await expect(page.locator(".plan")).toHaveCount(2);
  await page.locator(".plan", { hasText: "Publish it" }).click();
  await expect(page.locator(".bill-total")).toContainText("₹44.00");
  const payBtn = page.getByRole("button", { name: /Pay ₹44\.00 securely/ });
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

  // Aise hi: free for a week, or ₹39 for a year. Nothing else.
  await expect(page.locator(".plan")).toHaveCount(2);
  await expect(page.locator(".plan-price").first()).toContainText("Free");
  await expect(page.locator(".plan-price").nth(1)).toContainText("₹35");

  await page.locator(".plan").nth(1).click();
  await expect(page.locator(".bill-total")).toContainText("₹35.00");
  await expect(page.getByRole("button", { name: /Pay ₹35\.00/ })).toBeVisible();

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
  await expect(page.locator(".screen.on")).toContainText("₹44");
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

test("the Dussehra form never asks who it is for, and still lets you through", async ({ page }) => {
  /* Driven through the real screens rather than the API, because the bug
     this guards against only exists in the browser: the Next button was
     gated on a recipient name, and the Dussehra form does not ask for one.
     The button sat dead with nothing on screen explaining why, and no
     amount of API-level testing would have shown it. */
  await signIn(page.request);
  await page.goto("/");

  /* Named, not just ".festbar". Two festivals can be in season at once —
     mid-October has Dussehra a week away and Chhath a month away — and a
     bare class selector then picks whichever happens to come first. */
  await page.locator('.festbar[data-festival="dussehra"]').click();

  // No recipient box at all — not optional, absent.
  await expect(page.locator("#f_to")).toHaveCount(0);
  await expect(page.locator("#f_from")).toBeVisible();

  const cta = page.getByRole("button", { name: /Naam likho|Aage chalo/ });
  await page.locator("#f_from").fill("Ayush");
  await expect(cta, "the Next button must not wait for a name this form never asks for").toBeEnabled();

  // The live glimpse says who it is for, and for this one that is everybody.
  await expect(page.locator(".preview-title")).toContainText("Sabke liye");
  await expect(page.locator(".preview-title")).not.toContainText("Unke liye");

  await cta.click();
  await page.locator("#f_wishes").fill("Shubhkamnayein.\nSaal achha jaaye.");
  await page.getByRole("button", { name: /Bana do/ }).click();

  await page.locator(".plan", { hasText: "Try it free" }).click();
  // The free plan for this design is the long one, and the bill says so.
  await expect(page.locator(".bill")).toContainText("live for 20 days");
  await page.locator("#agree").check();

  /* The draft saves on a debounce, and publishing before it lands is
     refused with "this draft hasn't saved yet". Retried rather than slept
     through, so this does not become a test that fails on a slow machine. */
  const publish = page.getByRole("button", { name: "Free mein bana do" });
  await expect(async () => {
    await publish.click();
    await expect(page.locator("p.err")).toHaveCount(0, { timeout: 2_000 });
  }).toPass({ timeout: 20_000 });

  /* The finished screen says what is ready rather than who for, with no
     empty line under the heading where a name used to go. */
  await expect(page.locator("#h-done")).toContainText("It's ready to send", { timeout: 30_000 });
  await expect(page.locator(".party-name")).toHaveCount(0);
});


/* ---- the draft limit must never be able to end a purchase ---------------
   What went wrong, in order: a draft was created the instant somebody
   tapped a category, so browsing spent the same budget as buying; the
   result was ignored unless it was a 201, so one refusal left the builder
   with no draft for the rest of the session; and publishing then stopped
   with "this draft hasn't saved yet, give it a second and try again" —
   advice that could not work, because nothing ever tried again.

   These run with RL_DRAFT_CREATE forced down to 2 so the limit is reachable
   inside a test. ---------------------------------------------------- */

test.describe("when the draft budget is tight", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("looking through the designs costs nothing", async ({ page }) => {
    await signIn(page.request);
    await page.goto("/");

    /* Counted rather than inferred. Opening a design has to reach the
       OCCASION, which is what used to create the row — a loop that stops
       at the category passes against the broken code too, which is how the
       first version of this test fooled me. */
    let created = 0;
    page.on("request", (r) => {
      if (r.method() === "POST" && new URL(r.url()).pathname === "/api/drafts") created += 1;
    });

    await page.getByRole("button", { name: /Partner/ }).click();
    await page.getByRole("button", { name: /Surprise her/ }).click();
    await expect(page.locator("#f_to")).toBeVisible();
    await page.getByRole("button", { name: "Go back" }).click();
    await page.getByRole("button", { name: /Surprise him/ }).click();
    await expect(page.locator("#f_to")).toBeVisible();

    await page.waitForTimeout(2500); // longer than the autosave debounce
    expect(created, "opening designs must not create drafts").toBe(0);

    // And the first keystroke does create one, or nothing would ever save.
    await page.locator("#f_to").fill("Meera");
    await expect.poll(() => created, { timeout: 10_000 }).toBe(1);
  });

  test("a spent budget says how long to wait, and does not lie about it", async ({ page }) => {
    await signIn(page.request);

    /* Spend it deliberately, at whatever the real limit is rather than a
       number copied into the test. Bounded so a raised limit makes this
       fail loudly instead of looping. */
    let refused = false;
    for (let i = 0; i < 400 && !refused; i += 1) {
      const r = await page.request.post("/api/drafts", {
        data: { relationshipId: "partner", occasionId: "her", content: {} },
      });
      refused = r.status() === 429;
    }
    expect(refused, "could not reach the draft limit in 400 tries").toBe(true);

    await page.goto("/");
    await page.getByRole("button", { name: /Partner/ }).click();
    await page.getByRole("button", { name: /Surprise her/ }).click();
    await page.locator("#f_to").fill("Meera");
    await page.locator("#f_from").fill("Arjun");
    await page.getByRole("button", { name: /Naam likho|Aage chalo/ }).click();
    await page.locator("#f_memories").fill("The day we met.");
    await page.getByRole("button", { name: /Bana do/ }).click();
    await page.locator(".plan", { hasText: "Try it free" }).click();
    await page.locator("#agree").check();
    await page.getByRole("button", { name: /Free mein bana do/ }).click();

    /* It still cannot publish — the limit is real and is doing its job. What
       must not happen is the old message, which told somebody to wait a
       second when the actual wait was most of an hour. */
    const err = page.locator("p.err");
    await expect(err).toBeVisible();
    const text = await err.innerText();
    expect(text, "the old message promised a wait that was not true").not.toContain("Give it a second");
    expect(text, "it should say how long").toMatch(/\d+\s*second/i);
  });
});

test("switching design mid-session publishes the design on screen, not the previous one", async ({ page }) => {
  /* The worst bug this app has had. A draft row carries its own
     relationshipId, occasionId and templateKey, and the server builds the
     gift from THOSE rather than from whatever the browser is showing. The
     builder cleared the old draft id out of localStorage when you picked a
     new design but left it in memory, so the second gift was written into
     the first gift's draft and published as the first gift's DESIGN with
     the second gift's words inside it.

     Reported from the live site: somebody wrote a Dussehra greeting and the
     link opened a father's birthday page. */
  await signIn(page.request);
  await page.goto("/");

  // First gift: Papa's birthday. Taken far enough to create the draft.
  await page.getByRole("button", { name: /Parents/ }).click();
  await page.getByRole("button", { name: /Papa/ }).click();
  await page.locator("#f_to").fill("Papa");
  await page.locator("#f_from").fill("Ayush");
  await expect.poll(async () => (await page.request.get("/api/health")).status()).toBe(200);
  await page.waitForTimeout(2500); // let the first draft be created

  // Change your mind: back out and make the Dussehra greeting instead.
  const back = page.getByRole("button", { name: "Go back" });
  await back.click();
  await back.click();
  /* Named, not just ".festbar". Two festivals can be in season at once —
     mid-October has Dussehra a week away and Chhath a month away — and a
     bare class selector then picks whichever happens to come first. */
  await page.locator('.festbar[data-festival="dussehra"]').click();
  await page.locator("#f_from").fill("Ayush");
  await page.getByRole("button", { name: /Naam likho|Aage chalo/ }).click();
  await page.locator("#f_wishes").fill("Shubhkamnayein.");
  await page.getByRole("button", { name: /Bana do/ }).click();

  await page.locator(".plan", { hasText: "Try it free" }).click();
  // The bill is the proof before publishing: ₹0 and twenty days is Dussehra.
  await expect(page.locator(".bill")).toContainText("Dussehra");
  await page.locator("#agree").check();

  const publish = page.getByRole("button", { name: "Free mein bana do" });
  await expect(async () => {
    await publish.click();
    await expect(page.locator("p.err")).toHaveCount(0, { timeout: 2_000 });
  }).toPass({ timeout: 20_000 });

  const link = await page.locator(".linkbox code").innerText({ timeout: 30_000 });
  const html = await (await page.request.get(new URL(link).pathname)).text();

  // The gift that came out is the one that was on screen.
  expect(html, "published the wrong design").toContain("Happy Dussehra");
  expect(html, "the previous design leaked into this gift").not.toContain("superhero");
  expect(html).toContain("Shubhkamnayein");
});

test("the Instagram handle sits under the wordmark, on the opening screen only", async ({ page }) => {
  await page.goto("/");

  const ig = page.locator(".iglink");
  await expect(ig).toBeVisible();
  await expect(ig).toHaveAttribute("href", "https://www.instagram.com/ashrobs_tech01");
  /* Opens away from the gift somebody is in the middle of writing, and
     without handing Instagram a referrer or a handle on this window. */
  await expect(ig).toHaveAttribute("target", "_blank");
  await expect(ig).toHaveAttribute("rel", /noopener/);
  await expect(ig).toHaveAttribute("rel", /noreferrer/);

  // under the wordmark, not beside it
  const mark = await page.locator(".appname .mark").boundingBox();
  const link = await ig.boundingBox();
  expect(link!.y, "below the logo").toBeGreaterThan(mark!.y);
  expect(Math.abs(link!.x - mark!.x), "left-aligned with it").toBeLessThan(4);

  /* And gone once they start. The appbar is the one piece of chrome on
     every screen, and somebody halfway through writing a gift does not
     need a way off the site. */
  await page.getByRole("button", { name: /Partner/ }).click();
  await expect(page.locator(".iglink")).toHaveCount(0);
});
