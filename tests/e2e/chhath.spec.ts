import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { signIn } from "./_signin";

/**
 * The Chhath greeting: one page, a clock that follows the festival through
 * four days, and a journey through the four rituals.
 *
 * The clock is the part that needs testing hardest, because it is the only
 * thing in this catalogue whose correct behaviour changes depending on the
 * day it is read on — and three of its four states cannot be seen by opening
 * the page today. The browser's clock is moved instead.
 */

const PAID = { relationshipId: "festival", occasionId: "chhath" };

async function publishChhath(api: APIRequestContext, content?: Record<string, string>) {
  const draft = await (
    await api.post("/api/drafts", {
      data: {
        ...PAID,
        content: content ?? {
          from: "Ayush",
          wishes: "Suraj dev ki tarah aapka ghar roz ujala ho.\nAgle Chhath par phir ikatthe hon.",
        },
      },
    })
  ).json();
  const order = await (await api.post("/api/orders", { data: { draftId: draft.id } })).json();
  await api.post("/api/dev/settle", { data: { orderId: order.orderId } });
  const paid = await (await api.get(`/api/orders/${order.orderId}`)).json();
  expect(paid.status, "the greeting was published").toBe("paid");
  return paid.slug as string;
}

/**
 * Open the gift with the browser's clock set to a chosen moment.
 *
 * `Date.now` and the `Date` constructor are both replaced before any of the
 * page's own scripts run, because the clock reads both: `Date.parse` for the
 * ritual times and `Date.now()` for the tick. Added as an init script so it
 * is in place before config.js, not after.
 */
async function openAt(page: Page, slug: string, iso: string) {
  const fixed = new Date(iso).getTime();
  await page.addInitScript(`{
    const FIXED = ${fixed};
    const RealDate = Date;
    Date = class extends RealDate {
      constructor(...args) { if (args.length === 0) super(FIXED); else super(...args); }
      static now() { return FIXED; }
    };
    Date.parse = RealDate.parse;
    Date.UTC = RealDate.UTC;
  }`);
  await page.goto(`/g/${slug}`);
}

test("the greeting publishes and carries the sender's own words", async ({ page }) => {
  await signIn(page.request);
  const slug = await publishChhath(page.request);

  const res = await page.goto(`/g/${slug}`);
  expect(res?.status()).toBe(200);
  const html = (await res?.text()) ?? "";
  expect(html).toContain("/t/festival-chhath/styles.css");
  expect(html).not.toContain('src="config.js"');

  await expect(page.locator("#scene-chhath")).toContainText("Happy Chhath Puja");
  await page.locator("#cCta").click();
  await expect(page.locator("#scene-wishes")).toContainText("Suraj dev ki tarah");
  await expect(page.locator("#wFromName")).toHaveText("Ayush");
});

test("one button walks through all four rituals, in order", async ({ page }) => {
  await signIn(page.request);
  const slug = await publishChhath(page.request);
  await page.goto(`/g/${slug}`);

  // the opening screen, and nothing else
  await expect(page.locator("#scene-chhath")).toBeVisible();
  await expect(page.locator("#scene-d1")).not.toBeVisible();

  await page.locator("#cCta").click();
  await page.locator("#wCta").click();

  const days = [
    { id: "d1", name: "Nahay Khay", chip: "Kaddu-bhat" },
    { id: "d2", name: "Kharna", chip: "Gur ki kheer" },
    { id: "d3", name: "Sandhya Arghya", chip: "Thekua" },
    { id: "d4", name: "Usha Arghya", chip: "Prasad baantna" },
  ];

  for (const [i, day] of days.entries()) {
    const scene = page.locator(`#scene-${day.id}`);
    await expect(scene, `${day.name} is showing`).toBeVisible();
    await expect(scene).toContainText(day.name);
    await expect(scene.locator(".chips")).toContainText(day.chip);
    // each day has its own drawing, and it is a drawing rather than a photo
    await expect(scene.locator("svg.art")).toBeVisible();
    // and only one day is on screen at a time
    await expect(page.locator(".scene.on")).toHaveCount(1);
    if (i < days.length - 1) await page.locator(`#${day.id}Next`).click();
  }

  // the last day offers the way back rather than a fifth
  await expect(page.locator("#d4Restart")).toBeVisible();
  await expect(page.locator("#scene-d4")).toContainText("Chhathi Maiya ki jai");
  await page.locator("#d4Restart").click();
  await expect(page.locator("#scene-chhath")).toBeVisible();
});

/**
 * A speech engine that exists. The browsers in CI have no installed voices
 * at all, and voice.js deliberately renders nothing rather than a dead
 * button on such a device — so without this the speaker is correctly absent
 * and the test below would be checking nothing.
 */
async function fakeSpeech(page: Page) {
  await page.addInitScript(() => {
    const voices = [{ lang: "hi-IN", name: "Test hi", voiceURI: "t0", localService: true, default: true }];
    class U {
      text: string;
      lang = "";
      rate = 1;
      voice: unknown = null;
      onerror: (() => void) | null = null;
      onstart: (() => void) | null = null;
      constructor(t: string) { this.text = t; }
    }
    (window as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = U;
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices: () => voices,
        speak: (u: U) => setTimeout(() => u.onstart?.(), 0),
        cancel: () => {},
        speaking: false,
        pending: false,
        addEventListener: () => {},
      },
    });
  });
}

test("the speaker is the first thing on the page, above the greeting", async ({ page }) => {
  await signIn(page.request);
  const slug = await publishChhath(page.request, {
    from: "Ayush",
    wishes: "Shubh Chhath.",
    voice: "hi",
  });
  await fakeSpeech(page);
  await page.goto(`/g/${slug}`);

  const voice = page.locator("#voiceSlot .ek-voice-btn");
  await expect(voice).toBeVisible();

  /* Above the greeting, not under the button. The page starts talking the
     moment it opens, so the control that stops it has to be the first thing
     in reach — compared by where they actually land on screen, because DOM
     order alone would still pass if CSS moved it. */
  const speaker = await voice.boundingBox();
  const title = await page.locator("#cTitle").boundingBox();
  const cta = await page.locator("#cCta").boundingBox();
  expect(speaker!.y, "the speaker is above the greeting").toBeLessThan(title!.y);
  expect(speaker!.y, "and above the button").toBeLessThan(cta!.y);

  /* And the keyboard reaches it before it reaches the way forward. Not
     "first thing Tab lands on": the trail of dots across the top is real
     navigation and comes before the greeting in the DOM, which is correct.
     What matters is that the control which STOPS the talking comes before
     the control that moves you on. */
  const order: string[] = [];
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    order.push(
      await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        return el ? `${el.id || ""}.${el.className || ""}` : "";
      }),
    );
  }
  const speakerAt = order.findIndex((o) => o.includes("ek-voice-btn"));
  const ctaAt = order.findIndex((o) => o.startsWith("cCta"));
  expect(speakerAt, "the speaker is reachable by keyboard").toBeGreaterThanOrEqual(0);
  expect(ctaAt, "so is the button").toBeGreaterThanOrEqual(0);
  expect(speakerAt, "the mute comes before the way forward").toBeLessThan(ctaAt);
});

test("the clock counts to the next ritual and names it, all the way through", async ({ page }) => {
  await signIn(page.request);
  const slug = await publishChhath(page.request);

  /* Chhath 2026 is 13-16 November. Five moments, five different right
     answers — and four of them are impossible to see by opening the page on
     the day the test happens to run. */

  // a month out: counting to the first day, by name
  await openAt(page, slug, "2026-10-13T12:00:00+05:30");
  await expect(page.locator("#clockFor")).toContainText("Nahay Khay");
  await expect(page.locator("#count")).toBeVisible();
  await expect(page.locator("#cD")).toHaveText("30");
  await expect(page.locator("#rail li").first()).toHaveClass(/now/);

  // the morning of the first day: it says "aaj", not "tomorrow"
  await openAt(page, slug, "2026-11-13T05:00:00+05:30");
  await expect(page.locator("#clockFor")).toContainText("Aaj");
  await expect(page.locator("#clockFor")).toContainText("Nahay Khay");

  /* The afternoon of the first day. The old one-date clock would have died
     here — day one has happened and there are three left. */
  await openAt(page, slug, "2026-11-13T15:00:00+05:30");
  await expect(page.locator("#clockFor")).toContainText("Kharna");
  await expect(page.locator("#count")).toBeVisible();
  await expect(page.locator("#rail li").nth(0)).toHaveClass(/done/);
  await expect(page.locator("#rail li").nth(1)).toHaveClass(/now/);

  // the evening of the big day, counting down to the arghya itself
  await openAt(page, slug, "2026-11-15T16:30:00+05:30");
  await expect(page.locator("#clockFor")).toContainText("Aaj");
  await expect(page.locator("#clockFor")).toContainText("Sandhya Arghya");
  await expect(page.locator("#cM")).toHaveText("31");

  // after the last arghya but before it is over: no digits, still today
  await openAt(page, slug, "2026-11-16T07:00:00+05:30");
  await expect(page.locator("#clockFor")).toContainText("Usha Arghya");
  await expect(page.locator("#count")).not.toBeVisible();
  await expect(page.locator("#countDone")).not.toBeVisible();

  // and afterwards it says so rather than counting backwards into a year
  await openAt(page, slug, "2026-11-20T12:00:00+05:30");
  await expect(page.locator("#countDone")).toBeVisible();
  await expect(page.locator("#countDone")).toContainText("sampann");
  await expect(page.locator("#count")).not.toBeVisible();
});

test("the clock is the same festival for a cousin abroad", async ({ browser, page }) => {
  await signIn(page.request);
  const slug = await publishChhath(page.request);

  /* Chhath is about which day it is in India. Somebody opening the link in
     Dubai at ten in the evening on the 12th is three and a half hours behind
     Patna, where it is already the 13th — and the page must say "aaj",
     because in the only place the festival is happening, it is. */
  const abroad = await browser.newContext({ timezoneId: "Asia/Dubai" });
  const theirs = await abroad.newPage();
  await openAt(theirs, slug, "2026-11-13T01:00:00+05:30");
  await expect(theirs.locator("#clockFor")).toContainText("Aaj");
  await abroad.close();
});

test("a greeting with no name on it does not print a dangling 'ki or se'", async ({ page }) => {
  await signIn(page.request);
  const slug = await publishChhath(page.request, { from: "", wishes: "Shubh Chhath." });

  const res = await page.goto(`/g/${slug}`);
  const html = (await res?.text()) ?? "";
  expect(html).toContain("Happy Chhath Puja");
  expect(html).not.toContain("ki or se");
  expect(html).not.toContain("For someone");
});

test("the share card is the festival one, and says what the link is", async ({ page }) => {
  await signIn(page.request);
  const slug = await publishChhath(page.request);

  const res = await page.goto(`/g/${slug}`);
  const html = (await res?.text()) ?? "";
  // what WhatsApp shows before anybody taps
  expect(html).toContain("og-chhath.png");
  expect(html).toContain("Happy Chhath Puja, Ayush ki or se");
  // and it is still not indexable
  expect(res?.headers()["x-robots-tag"]).toContain("noindex");
});
