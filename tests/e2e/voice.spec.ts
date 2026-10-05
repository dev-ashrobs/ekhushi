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
async function fakeSpeech(page: Page, langs: string[]) {
  await page.addInitScript((installed: string[]) => {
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
      constructor(t: string) {
        this.text = t;
      }
    }
    (window as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = U;

    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices: () => voices,
        speak: (u: U) => spoken.push({ text: u.text, lang: u.lang, voice: u.voice?.name ?? "" }),
        cancel: () => {},
        addEventListener: () => {},
      },
    });
  }, langs);
}

const said = (page: Page) =>
  page.evaluate(() => (window as unknown as { __spoken: { text: string }[] }).__spoken.map((s) => s.text));

test("a gift bought without a voice has no voice control at all", async ({ request, page }) => {
  await fakeSpeech(page, ["en-IN", "hi-IN"]);
  await page.goto(`/g/${await publish(request)}`);
  await expect(page.locator(".ek-voice")).toHaveCount(0);
  expect(await said(page)).toEqual([]);
});

test("a device with no installed voices is offered nothing rather than a dead button", async ({ request, page }) => {
  // No fakeSpeech: the real engine here has zero voices, which is exactly the
  // desktop-with-no-Hindi case this has to survive.
  await page.goto(`/g/${await publish(request, "hi")}`);
  await expect(page.locator(".ek-voice")).toHaveCount(0);
});

test("nothing is spoken until the person asks for it", async ({ request, page }) => {
  await fakeSpeech(page, ["en-IN"]);
  await page.goto(`/g/${await publish(request, "en")}`);

  const btn = page.locator(".ek-voice-btn");
  await expect(btn).toBeVisible();
  await expect(btn).toHaveAttribute("aria-pressed", "false");
  // No offer to switch the language of something that is not speaking.
  await expect(page.locator(".ek-voice-lang")).toBeHidden();
  // The page has been open and idle. A gift that starts talking by itself is
  // the failure this whole design is arranged around.
  await page.waitForTimeout(1200);
  expect(await said(page)).toEqual([]);

  await btn.click();
  await expect(btn).toHaveAttribute("aria-pressed", "true");
  const lines = await said(page);
  expect(lines.length).toBe(1);
  expect(lines[0]).toContain("Aarav"); // it uses their actual name
  expect(lines[0]).toMatch(/tap/i);
});

test("it says the right thing for the scene they are on", async ({ request, page }) => {
  await fakeSpeech(page, ["en-IN"]);
  await page.goto(`/g/${await publish(request, "en")}`);
  await page.locator(".ek-voice-btn").click();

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
  await page.locator(".ek-voice-btn").click();

  const spoken = await page.evaluate(
    () => (window as unknown as { __spoken: { text: string; voice: string }[] }).__spoken,
  );
  expect(spoken[0]!.voice).toBe("Test hi-IN");
  expect(/[ऀ-ॿ]/.test(spoken[0]!.text)).toBe(true);
});

test("Hindi on a phone with no Hindi voice falls back to Latin script, not silence", async ({ request, page }) => {
  await fakeSpeech(page, ["en-US"]); // the ordinary desktop
  await page.goto(`/g/${await publish(request, "hi")}`);
  await page.locator(".ek-voice-btn").click();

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

  await page.locator(".ek-voice-btn").click();
  const swap = page.locator(".ek-voice-lang");
  await expect(swap).toBeVisible();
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
