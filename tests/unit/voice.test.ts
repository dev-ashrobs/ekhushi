import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildConfig } from "@/templates/render";
import { TEMPLATES } from "@/templates/registry";
import {
  DEFAULT_VOICE_GENDER,
  DEFAULT_VOICE_LANG,
  VOICE_CHOICES,
  VOICE_GENDERS,
  voiceGender,
  voiceLang,
} from "@/lib/voice";

const DESIGNS = Object.entries(TEMPLATES);
const SCRIPTS = ["en", "hi", "hinglish"] as const;
const shared = readFileSync(
  path.join(process.cwd(), "templates", "his-birthday-candlelit", "voice.js"),
  "utf8",
);

describe("who gets a voice", () => {
  it("speaks Hindi or English, and never nothing", () => {
    expect(voiceLang("hi")).toBe("hi");
    expect(voiceLang("en")).toBe("en");
    /* Silence is no longer one of the options. Anything unrecognised — an
       old draft from when "off" existed, a hand-edited one, a stale stored
       value — falls back to the default language rather than to a gift that
       does not speak. */
    for (const odd of ["", "HI", "off", "hinglish", "fr", " hi", null, undefined, 1, {}, ["hi"]]) {
      expect(voiceLang(odd), String(odd)).toBe(DEFAULT_VOICE_LANG);
    }
  });

  it("offers two choices and no way to decline", () => {
    expect(VOICE_CHOICES.map((c) => c.id).sort()).toEqual(["en", "hi"]);
    expect(VOICE_CHOICES.some((c) => !c.id), "an empty choice is an off switch").toBe(false);
  });

  it("takes a man's or a woman's voice, and nothing else", () => {
    expect(voiceGender("m")).toBe("m");
    expect(voiceGender("f")).toBe("f");
    /* Same rule as the language: an unrecognised value is a preference
       nobody can act on, not a reason to stop speaking. */
    for (const odd of ["", "M", "male", "woman", null, undefined, 0, {}, ["m"]]) {
      expect(voiceGender(odd), String(odd)).toBe(DEFAULT_VOICE_GENDER);
    }
    expect(VOICE_GENDERS.map((c) => c.id).sort()).toEqual(["f", "m"]);
  });

  for (const [key] of DESIGNS) {
    it(`${key} carries the chosen voice, defaulting rather than dropping it`, async () => {
      expect((await buildConfig(key, { to: "X", voice: "hi", voiceGender: "m" })).voiceGender).toBe("m");
      expect((await buildConfig(key, { to: "X", voice: "hi", voiceGender: "f" })).voiceGender).toBe("f");
      expect((await buildConfig(key, { to: "X", voice: "hi" })).voiceGender).toBe(DEFAULT_VOICE_GENDER);
    });
  }

  for (const [key] of DESIGNS) {
    it(`${key} carries the buyer's choice, and speaks regardless`, async () => {
      expect((await buildConfig(key, { to: "Someone", voice: "hi" })).voiceLang).toBe("hi");
      expect((await buildConfig(key, { to: "Someone", voice: "en" })).voiceLang).toBe("en");
      // No choice stored, or an unusable one: it still speaks.
      expect((await buildConfig(key, { to: "Someone" })).voiceLang).toBe(DEFAULT_VOICE_LANG);
      expect((await buildConfig(key, { to: "Someone", voice: "de-DE" })).voiceLang).toBe(DEFAULT_VOICE_LANG);
    });
  }

  it("offers the choice in the builder exactly where lines exist", () => {
    // The builder reads this flag, the renderer reads the config. They are
    // two different sources and this is the seam where they can drift.
    for (const [key, spec] of DESIGNS) {
      const hasLines = readFileSync(
        path.join(process.cwd(), "templates", spec.dir, "config.js"),
        "utf8",
      ).includes("voice: {");
      expect(Boolean(spec.voice), `${key}: registry flag disagrees with config.js`).toBe(hasLines);
    }
  });

  it("never sets a language on a design that ships no lines", async () => {
    /* The guard that makes the rollout safe: `voiceLang` is written only
       where the design has words to say. Today every design does, so this
       checks the pairing holds rather than that some design lacks it. */
    for (const [key] of DESIGNS) {
      const cfg = await buildConfig(key, { to: "Someone", voice: "hi" });
      expect(Boolean(cfg.voice), `${key}: voiceLang set with no voice block`).toBe(
        cfg.voiceLang !== undefined,
      );
    }
  });
});

describe("the lines themselves", () => {
  for (const [key, spec] of DESIGNS) {
    it(`${key} ships every screen in all three scripts`, async () => {
      const cfg = await buildConfig(key, { to: "Someone" });
      const voice = cfg.voice as Record<string, Record<string, string>>;
      expect(voice, `${key} has no voice block`).toBeDefined();

      // Whatever screens the English version names, the other two must match
      // exactly — a missing Hindi line is silence at the moment it matters.
      const screens = Object.keys(voice.en!).sort();
      expect(Array.isArray(voice.watch) || voice.watch === undefined).toBe(true);
      expect(screens.length, `${key} names too few screens`).toBeGreaterThanOrEqual(5);
      for (const script of SCRIPTS) {
        expect(Object.keys(voice[script]!).sort(), `${key}.${script}`).toEqual(screens);
        for (const s of screens) expect(voice[script]![s], `${key}.${script}.${s}`).toBeTruthy();
      }
      for (const s of ["enable", "stop"]) expect(screens).toContain(s);
    });

    it(`${key} names the screens the design actually has`, async () => {
      const cfg = await buildConfig(key, { to: "Someone" });
      const voice = cfg.voice as Record<string, Record<string, string>>;
      const page = readFileSync(path.join(process.cwd(), "templates", spec.dir, spec.pages[0]!), "utf8");

      // A line keyed to a screen that does not exist is a line nobody hears.
      /* [a-z0-9_], not [a-z_]. A design whose screens are numbered — the
         four days of Chhath are `scene-d1` to `scene-d4` — matched nothing
         at all under the old pattern, and the test then declared every one
         of its day lines unreachable. The scene ids were right; the regex
         reading them was not. */
      const scenes = [...page.matchAll(/id="scene-([a-z0-9_]+)"/g)].map((m) => m[1]!);
      if (!scenes.length) return; // the four-page design keys on its pages instead

      // A line may also be keyed to a watched moment rather than a screen —
      // the cake going out, the letter opening — which the design names for
      // itself. Anything keyed to neither is a line nobody ever hears.
      const watched = (Array.isArray(voice.watch) ? (voice.watch as unknown as { say: string }[]) : [])
        .map((w) => w.say);
      const allowed = [...scenes, ...watched, "enable", "stop"];
      for (const k of Object.keys(voice.en!)) {
        expect(allowed, `${key}: "${k}" is neither a screen nor a watched moment`).toContain(k);
      }
    });

    it(`${key} keeps every line short enough that Chrome will not cut it off`, async () => {
      const cfg = await buildConfig(key, { to: "Someone" });
      const voice = cfg.voice as Record<string, Record<string, string>>;
      for (const script of SCRIPTS) {
        for (const [k, text] of Object.entries(voice[script]!)) {
          expect(text.length, `${key}.${script}.${k} is ${text.length} characters`).toBeLessThan(170);
        }
      }
    });

    it(`${key} writes Hindi in Devanagari and the fallback in Latin`, async () => {
      const cfg = await buildConfig(key, { to: "Someone" });
      const voice = cfg.voice as Record<string, Record<string, string>>;
      const dev = /[ऀ-ॿ]/;
      const spoken = Object.entries(voice.hi!).filter(([k]) => k !== "enable" && k !== "stop");
      expect(spoken.some(([, t]) => dev.test(t)), `${key}: hi is not in Devanagari`).toBe(true);
      // The fallback exists precisely because an English voice cannot read
      // Devanagari, so a stray Devanagari character in it defeats the point.
      for (const [k, text] of Object.entries(voice.hinglish!)) {
        expect(dev.test(text), `${key}.hinglish.${k} is not Latin script`).toBe(false);
      }
    });

    it(`${key} carries the identical shared script`, () => {
      expect(readFileSync(path.join(process.cwd(), "templates", spec.dir, "voice.js"), "utf8")).toBe(
        shared,
      );
    });
  }
});

describe("the voice script itself", () => {
  it("speaks as soon as the gift opens, and can always be stopped", () => {
    /* The contract was the other way round until October 2026: nothing was
       spoken until the reader found a button. It is now deliberately
       autoplay — a gift reads itself out the moment the link is opened —
       so the things that matter are that it starts by itself and that
       stopping it is always one tap away. */
    expect(shared, "no autostart").toContain("autostart()");
    expect(/speak\s*\(/.test(shared)).toBe(true);
    expect(shared, "no way to mute it").toContain('toggle.addEventListener("click"');
  });

  it("falls back to the first touch when the browser refuses to autoplay", () => {
    /* Browsers refuse speech before the page has been touched, and they
       refuse it SILENTLY — speak() accepts the utterance and never starts
       it. Without this fallback the gift is simply mute on every iPhone. */
    expect(shared, "nothing watches whether speech actually began").toContain("onstart");
    expect(shared).toContain("pointerdown");
    expect(shared).toContain("touchstart");
  });

  it("remembers a mute across the four-page design", () => {
    /* Four separate documents. Muting the first and tapping through would
       otherwise be spoken at three more times. */
    expect(shared).toContain("ek-voice-muted");
    expect(shared).toContain("rememberMute");
  });

  it("the control is a speaker, not a sentence", () => {
    // An icon needs no translating; the accessible name carries the words.
    expect(shared).toContain('icon.textContent = state.on ? "🔊" : "🔇"');
    expect(shared, "the icon-only button has no accessible name").toContain('toggle.setAttribute("aria-label"');
    expect(shared, "a visible text label is back").not.toContain("ek-voice-label");
  });

  it("leaves the gift alone when it was not bought with a voice", () => {
    expect(shared).toContain('if (WANT !== "hi" && WANT !== "en") return;');
  });

  it("stops talking when the tab goes away", () => {
    expect(shared).toContain('"visibilitychange"');
    expect(shared).toContain('"pagehide"');
  });

  it("is written for any design rather than one of them", () => {
    /* It reads the screens off the page and the words out of whichever config
       the design defines, so the same file serves all ten. A template name
       appearing in here would mean that had quietly stopped being true. */
    for (const [, spec] of DESIGNS) expect(shared).not.toContain(spec.dir);
    expect(shared).toContain('document.querySelectorAll(".scene[id^=\'scene-\']")');
    expect(shared).toContain("data-page-key");
  });

  it("does not reach into the template's own script", () => {
    expect(shared).toContain("MutationObserver");
    expect(shared).toContain('"hashchange"');
  });
});

describe("where the control sits", () => {
  for (const [key, spec] of DESIGNS) {
    it(`${key} offers it on the opening screen, outside the button row`, () => {
      const page = readFileSync(path.join(process.cwd(), "templates", spec.dir, spec.pages[0]!), "utf8");
      expect(page, `${key} has no slot for the control`).toContain('id="voiceSlot"');

      /* It has to sit under the opening button, not inside the row that holds
         it: those rows are flex, so a control dropped in one lands beside the
         button and overlaps it. Measured in a browser once; kept honest here. */
      const i = page.indexOf('id="voiceSlot"');
      const before = page.slice(0, i);
      const opens = (before.match(/<div class="actions"/g) ?? []).length;
      const closes = (before.match(/<\/div>/g) ?? []).length;
      if (opens > 0) {
        expect(closes, `${key}: the slot is still inside the button row`).toBeGreaterThanOrEqual(opens);
      }
    });
  }
});
