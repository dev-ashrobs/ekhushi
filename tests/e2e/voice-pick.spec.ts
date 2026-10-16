import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { signIn } from "./_signin";

/**
 * Which of the phone's voices reads the gift, and how visible the control is.
 *
 * The voices belong to the device, so none of this can be checked against a
 * real one: the browsers in CI have no voices installed at all. A phone is
 * stood in for instead — a list of names exactly as Android, iOS and Windows
 * spell them — and the test asserts which name came back out.
 *
 * Worth testing rather than eyeballing, because getting it wrong is silent.
 * A gift read by the robotic engine instead of the neural one sitting beside
 * it in the same list sounds worse and reports no error at all.
 */

type FakeVoice = { name: string; lang: string; local?: boolean; def?: boolean };

/** A phone with exactly these voices installed, and a record of what it said. */
async function phoneWith(page: Page, voices: FakeVoice[]) {
  await page.addInitScript((list: FakeVoice[]) => {
    const vs = list.map((v, i) => ({
      name: v.name,
      lang: v.lang,
      voiceURI: `v${i}`,
      localService: v.local !== false,
      default: Boolean(v.def),
    }));
    const spoken: { text: string; voice: string; lang: string }[] = [];
    (window as unknown as { __spoken: typeof spoken }).__spoken = spoken;

    class U {
      text: string;
      lang = "";
      rate = 1;
      voice: { name: string } | null = null;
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
        getVoices: () => vs,
        speak: (u: U) => {
          spoken.push({ text: u.text, voice: u.voice?.name ?? "", lang: u.lang });
          setTimeout(() => u.onstart?.(), 0);
        },
        cancel: () => {},
        speaking: false,
        pending: false,
        addEventListener: () => {},
      },
    });
  }, voices);
}

const usedVoice = (page: Page) =>
  page.evaluate(() => (window as unknown as { __spoken: { voice: string }[] }).__spoken[0]?.voice ?? "");

async function publish(
  api: APIRequestContext,
  content: Record<string, string> = {},
) {
  const draft = await (
    await api.post("/api/drafts", {
      data: {
        relationshipId: "partner",
        occasionId: "him",
        content: { to: "Aarav", from: "Meera", reasons: "The way you explain things.", voice: "hi", ...content },
      },
    })
  ).json();
  const order = await (await api.post("/api/orders", { data: { draftId: draft.id } })).json();
  await api.post("/api/dev/settle", { data: { orderId: order.orderId } });
  return (await (await api.get(`/api/orders/${order.orderId}`)).json()).slug as string;
}

/* The names below are the real ones these platforms ship. */
const ROBOT_HI = { name: "Hindi India", lang: "hi-IN" };
const NEURAL_HI_F = { name: "Microsoft Swara Online (Natural) - Hindi (India)", lang: "hi-IN" };
const NEURAL_HI_M = { name: "Microsoft Madhur Online (Natural) - Hindi (India)", lang: "hi-IN" };
const COMPACT_HI_M = { name: "Rishi (Compact)", lang: "hi-IN" };

test("the good voice wins, even when the robotic one is listed first", async ({ page }) => {
  await signIn(page.request);
  const slug = await publish(page.request);

  /* The whole reason this exists. Android lists its old engine above the
     neural one, and taking the first match — which is what this used to do
     — meant every gift on that phone was read by the worse of the two. */
  await phoneWith(page, [ROBOT_HI, NEURAL_HI_F]);
  await page.goto(`/g/${slug}`);
  await expect.poll(() => usedVoice(page)).toContain("Swara");
});

test("the sender's choice of a man's or a woman's voice is honoured", async ({ page }) => {
  await signIn(page.request);

  const female = await publish(page.request, { voiceGender: "f" });
  await phoneWith(page, [NEURAL_HI_M, NEURAL_HI_F]);
  await page.goto(`/g/${female}`);
  await expect.poll(() => usedVoice(page)).toContain("Swara");

  const male = await publish(page.request, { voiceGender: "m" });
  const other = await page.context().newPage();
  await phoneWith(other, [NEURAL_HI_F, NEURAL_HI_M]);
  await other.goto(`/g/${male}`);
  await expect.poll(() => usedVoice(other)).toContain("Madhur");
  await other.close();
});

test("a good voice of the wrong gender beats a bad one of the right gender", async ({ page }) => {
  await signIn(page.request);
  const slug = await publish(page.request, { voiceGender: "m" });

  /* The preference tips the ranking; it does not override it. A neural
     woman's voice is a better gift than a robotic man's, and somebody who
     picked "mardana" would rather be read well than read by a man. */
  await phoneWith(page, [NEURAL_HI_F, COMPACT_HI_M]);
  await page.goto(`/g/${slug}`);
  await expect.poll(() => usedVoice(page)).toContain("Swara");
});

test("a phone with one voice still speaks, whatever was chosen", async ({ page }) => {
  await signIn(page.request);
  const slug = await publish(page.request, { voiceGender: "m" });

  /* The common case on a cheap Android, and the one that must not fail
     silently: there is no man's Hindi voice to be had, so the gift is read
     by the one that exists rather than not read at all. */
  await phoneWith(page, [NEURAL_HI_F]);
  await page.goto(`/g/${slug}`);
  await expect.poll(() => usedVoice(page)).toContain("Swara");
});

test("an Indian English voice is preferred to an American one", async ({ page }) => {
  await signIn(page.request);
  const slug = await publish(page.request, { voice: "en" });

  await phoneWith(page, [
    { name: "Samantha", lang: "en-US", def: true },
    { name: "Google UK English Female", lang: "en-GB" },
    { name: "Microsoft Neerja Online (Natural) - English (India)", lang: "en-IN" },
  ]);
  await page.goto(`/g/${slug}`);
  // Indian names and places land closer to right in an Indian voice.
  await expect.poll(() => usedVoice(page)).toContain("Neerja");
});

test("the speaker says what it does, and stops asking to be noticed", async ({ page }) => {
  await signIn(page.request);
  const slug = await publish(page.request);
  await phoneWith(page, [NEURAL_HI_F]);
  await page.goto(`/g/${slug}`);

  const control = page.locator(".ek-voice");
  const btn = page.locator(".ek-voice-btn");
  await expect(btn).toBeVisible();

  /* A word beside the icon. A bare round speaker reads as decoration, which
     is why people were not realising a gift could read itself to them. */
  await expect(page.locator(".ek-voice-word")).not.toHaveText("");

  // the ring that draws the eye, and then gives up
  await expect(control).toHaveClass(/ek-voice--new/);
  await page.mouse.click(5, 5);
  await expect(control).not.toHaveClass(/ek-voice--new/);
});

test("the control starts in the corner when the slot would open off-screen", async ({ page }) => {
  await signIn(page.request);
  const slug = await publish(page.request);
  await phoneWith(page, [NEURAL_HI_F]);

  /* A short viewport stands in for the designs whose slot sits under a
     full-width photograph: in the markup it is on the opening screen, on
     the phone it is two scrolls down. A control nobody scrolls to is a
     control nobody uses, so it starts floating instead. */
  await page.setViewportSize({ width: 390, height: 380 });
  await page.goto(`/g/${slug}`);
  await expect(page.locator(".ek-voice")).toHaveClass(/floating/);
  await expect(page.locator(".ek-voice-btn")).toBeInViewport();

  // and on a tall screen it sits in the design's own slot, as before
  const tall = await page.context().newPage();
  await phoneWith(tall, [NEURAL_HI_F]);
  await tall.setViewportSize({ width: 390, height: 1400 });
  await tall.goto(`/g/${slug}`);
  await expect(tall.locator("#voiceSlot .ek-voice-btn")).toBeVisible();
  await expect(tall.locator(".ek-voice")).not.toHaveClass(/floating/);
  await tall.close();
});
