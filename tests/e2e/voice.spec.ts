import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { signIn } from "./_signin";

test.beforeEach(async ({ request }) => {
  await signIn(request);
});

/** "Surprise him" — the one design that ships spoken guidance so far. */
async function publish(request: APIRequestContext, voice?: string) {
  const content: Record<string, string> = {
    to: "Aarav",
    from: "Meera",
    reasons: "The way you explain things.\nThat laugh.",
  };
  if (voice !== undefined) content.voice = voice;

  const d = await request.post("/api/drafts", {
    data: { relationshipId: "partner", occasionId: "him", content },
  });
  expect(d.status()).toBe(201);
  const draftId = (await d.json()).id as string;

  const order = await (await request.post("/api/orders", { data: { draftId } })).json();
  await request.post("/api/dev/settle", { data: { orderId: order.orderId } });
  return (await (await request.get(`/api/orders/${order.orderId}`)).json()).slug as string;
}

/**
 * A speech engine that writes down what it was asked to say.
 *
 * The browsers in CI have no installed voices at all, so the real engine can
 * only ever prove the silent case. This stands in for a phone that does have
 * them, which is the only way to check that the right words come out at the
 * right moment.
 */
/**
 * @param blocked stands in for a browser that refuses to autoplay speech —
 * iOS Safari and most mobile Chrome. The refusal is silent: `speak()` takes
 * the utterance and simply never starts it, so `onstart` not firing is the
 * only signal there is.
 */
async function fakeSpeech(page: Page, langs: string[], blocked = false) {
  await page.addInitScript(
    ({ installed, blocked }: { installed: string[]; blocked: boolean }) => {
    const voices = installed.map((lang, i) => ({
      lang,
      name: `Test ${lang}`,
      voiceURI: `test-${i}`,
      localService: true,
      default: i === 0,
    }));
    const spoken: { text: string; lang: string; voice: string }[] = [];
    (window as unknown as { __spoken: typeof spoken }).__spoken = spoken;

    class U {
      text: string;
      lang = "";
      rate = 1;
      voice: { lang: string; name: string } | null = null;
      onerror: (() => void) | null = null;
      onstart: (() => void) | null = null;
      constructor(t: string) {
        this.text = t;
      }
    }
    (window as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = U;

    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices: () => voices,
        speak: (u: U) => {
          spoken.push({ text: u.text, lang: u.lang, voice: u.voice?.name ?? "" });
          // A real engine reports that it began; voice.js uses this to tell
          // "speaking" apart from "silently refused by autoplay policy".
          if (!blocked) setTimeout(() => u.onstart?.(), 0);
        },
        cancel: () => {},
        speaking: false,
        pending: false,
        addEventListener: () => {},
      },
    });
    },
    { installed: langs, blocked },
  );
}

const said = (page: Page) =>
  page.evaluate(() => (window as unknown as { __spoken: { text: string }[] }).__spoken.map((s) => s.text));

test("every gift speaks, even one whose buyer never touched the setting", async ({ request, page }) => {
  /* There is no "off" any more. A draft with no voice chosen — an older one,
     or somebody who skipped the question — still produces a speaking gift,
     in the default language. */
  await fakeSpeech(page, ["en-IN", "hi-IN"]);
  await page.goto(`/g/${await publish(request)}`);
  await expect(page.locator(".ek-voice-btn")).toBeVisible();
  await expect.poll(async () => (await said(page)).length).toBeGreaterThan(0);
});

test("a device with no installed voices is offered nothing rather than a dead button", async ({ request, page }) => {
  // No fakeSpeech: the real engine here has zero voices, which is exactly the
  // desktop-with-no-Hindi case this has to survive.
  await page.goto(`/g/${await publish(request, "hi")}`);
  await expect(page.locator(".ek-voice")).toHaveCount(0);
});

test("it starts talking the moment the gift opens", async ({ request, page }) => {
  await fakeSpeech(page, ["en-IN"]);
  await page.goto(`/g/${await publish(request, "en")}`);

  const btn = page.locator(".ek-voice-btn");
  await expect(btn).toBeVisible();
  await expect(btn).toHaveAttribute("aria-pressed", "true");

  // Nobody touched anything, and it is already reading the first screen.
  await expect.poll(async () => (await said(page)).length).toBe(1);
  const lines = await said(page);
  expect(lines[0]).toContain("Aarav"); // it uses their actual name
});

test("a browser that refuses to autoplay still speaks, from the first touch", async ({ request, page }) => {
  /* iOS Safari and most mobile Chrome. The refusal is silent — speak() is
     accepted and never starts — so without the fallback the gift is simply
     mute on most phones, and nothing anywhere reports it. */
  await fakeSpeech(page, ["en-IN"], true);
  await page.goto(`/g/${await publish(request, "en")}`);
  await expect(page.locator(".ek-voice-btn")).toBeVisible();

  // Give the autostart attempt and its 350ms arming window time to pass.
  await page.waitForTimeout(900);

  await page.mouse.click(5, 5); // the first touch anywhere
  await expect
    .poll(async () => (await said(page)).length, { timeout: 5_000 })
    .toBeGreaterThan(0);
});

test("the speaker mutes it, and the mute is remembered on the next page", async ({ request, page }) => {
  await fakeSpeech(page, ["en-IN"]);
  const slug = await publish(request, "en");
  await page.goto(`/g/${slug}`);

  const btn = page.locator(".ek-voice-btn");
  await expect.poll(async () => (await said(page)).length).toBe(1);

  await btn.click();
  await expect(btn).toHaveAttribute("aria-pressed", "false");

  // Reopening must not start it up again — that is the whole point of a mute.
  await page.reload();
  await expect(page.locator(".ek-voice-btn")).toHaveAttribute("aria-pressed", "false");
  await page.waitForTimeout(900);
  expect(await said(page), "it spoke again after being muted").toEqual([]);
});

test("it says the right thing for the scene they are on", async ({ request, page }) => {
  await fakeSpeech(page, ["en-IN"]);
  await page.goto(`/g/${await publish(request, "en")}`);
  // Already talking — the opening line lands without anybody doing anything.
  await expect.poll(async () => (await said(page)).length).toBe(1);

  await page.locator("#coverCta").click();
  await expect.poll(async () => (await said(page)).length).toBe(2);
  expect((await said(page))[1]).toMatch(/card/i);

  await page.locator("#reasonsCta").click();
  await expect.poll(async () => (await said(page)).length).toBe(3);
  expect((await said(page))[2]).toMatch(/candle/i);

  // Blowing out every candle is the moment worth narrating, and it is driven
  // by the template's own closure — proof the MutationObserver reaches it.
  const candles = page.locator(".candle");
  const n = await candles.count();
  for (let i = 0; i < n; i++) await candles.nth(i).click();
  await expect.poll(async () => (await said(page)).length).toBe(4);
  expect((await said(page))[3]).toMatch(/wish/i);
});

test("Hindi is spoken in Devanagari by a Hindi voice when the phone has one", async ({ request, page }) => {
  await fakeSpeech(page, ["en-IN", "hi-IN"]);
  await page.goto(`/g/${await publish(request, "hi")}`);
  await expect.poll(async () => (await said(page)).length).toBe(1);

  const spoken = await page.evaluate(
    () => (window as unknown as { __spoken: { text: string; voice: string }[] }).__spoken,
  );
  expect(spoken[0]!.voice).toBe("Test hi-IN");
  expect(/[ऀ-ॿ]/.test(spoken[0]!.text)).toBe(true);
});

test("Hindi on a phone with no Hindi voice falls back to Latin script, not silence", async ({ request, page }) => {
  await fakeSpeech(page, ["en-US"]); // the ordinary desktop
  await page.goto(`/g/${await publish(request, "hi")}`);
  await expect.poll(async () => (await said(page)).length).toBe(1);

  const spoken = await page.evaluate(
    () => (window as unknown as { __spoken: { text: string; voice: string }[] }).__spoken,
  );
  expect(spoken.length).toBe(1);
  expect(spoken[0]!.voice).toBe("Test en-US");
  // Handing Devanagari to an English voice produces nonsense or nothing.
  expect(/[ऀ-ॿ]/.test(spoken[0]!.text)).toBe(false);
  expect(spoken[0]!.text).toContain("Aarav");
  expect(spoken[0]!.text).toMatch(/mubarak/i);
});

test("the recipient can switch language and turn it off again", async ({ request, page }) => {
  await fakeSpeech(page, ["en-IN", "hi-IN"]);
  await page.goto(`/g/${await publish(request, "en")}`);

  // On from the start, so the language chip is there straight away.
  const swap = page.locator(".ek-voice-lang");
  await expect(swap).toBeVisible();
  await expect.poll(async () => (await said(page)).length).toBe(1);
  await swap.click();

  await expect.poll(async () => (await said(page)).length).toBe(2);
  const spoken = await page.evaluate(
    () => (window as unknown as { __spoken: { text: string }[] }).__spoken,
  );
  expect(/[ऀ-ॿ]/.test(spoken[1]!.text)).toBe(true);

  // Off means off: the control stays, the language chip goes, nothing more
  // is said no matter where they go next.
  await page.locator(".ek-voice-btn").click();
  await expect(swap).toBeHidden();
  await page.locator("#coverCta").click();
  await page.waitForTimeout(400);
  expect((await said(page)).length).toBe(2);
});

test("a friend's gift gets the voice assistant too, saying nothing romantic", async ({ request, page }) => {
  await fakeSpeech(page, ["en-IN", "hi-IN"]);

  for (const occasionId of ["him", "her"]) {
    const d = await request.post("/api/drafts", {
      data: {
        relationshipId: "friends",
        occasionId,
        content: {
          to: occasionId === "him" ? "Rohan" : "Diya",
          from: "Arjun",
          [occasionId === "him" ? "reasons" : "memories"]: "You show up, every single time.",
          voice: "hi",
        },
      },
    });
    expect(d.status()).toBe(201);
    const draftId = (await d.json()).id as string;
    const order = await (await request.post("/api/orders", { data: { draftId } })).json();
    await request.post("/api/dev/settle", { data: { orderId: order.orderId } });
    const slug = (await (await request.get(`/api/orders/${order.orderId}`)).json()).slug as string;

    await page.goto(`/g/${slug}`);
    const btn = page.locator(".ek-voice-btn");
    await expect(btn, `friends/${occasionId} has no voice button`).toBeVisible();
    await btn.click();

    const spoken = await page.evaluate(
      () => (window as unknown as { __spoken: { text: string }[] }).__spoken.map((s) => s.text),
    );
    expect(spoken.length, `friends/${occasionId} said nothing`).toBe(1);
    // It greets them by name, and it borrows the partner design's words — so
    // this is where a romantic line would reach a friend's phone.
    expect(spoken[0]).toContain(occasionId === "him" ? "Rohan" : "Diya");
    expect(spoken[0]).not.toMatch(/प्यार|मोहब्बत|my love/i);
  }
});
