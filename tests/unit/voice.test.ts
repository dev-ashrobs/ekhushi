import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildConfig } from "@/templates/render";
import { TEMPLATES } from "@/templates/registry";
import { voiceLang } from "@/lib/voice";

const DIR = path.join(process.cwd(), "templates", "his-birthday-candlelit");

describe("who gets a voice", () => {
  it("only ever speaks Hindi, English or nothing", () => {
    expect(voiceLang("hi")).toBe("hi");
    expect(voiceLang("en")).toBe("en");
    for (const bad of ["", "HI", "hinglish", "fr", " hi", null, undefined, 1, {}, ["hi"]]) {
      expect(voiceLang(bad)).toBe("");
    }
  });

  it("carries the buyer's choice into the gift's config", async () => {
    const cfg = await buildConfig("his_birthday_candlelit", { to: "Aarav", voice: "hi" });
    expect(cfg.voiceLang).toBe("hi");
  });

  it("leaves a gift silent when nothing was chosen", async () => {
    const cfg = await buildConfig("his_birthday_candlelit", { to: "Aarav" });
    expect(cfg.voiceLang).toBe("");
  });

  it("refuses a hand-edited draft asking for some other language", async () => {
    const cfg = await buildConfig("his_birthday_candlelit", { to: "Aarav", voice: "de-DE" });
    expect(cfg.voiceLang).toBe("");
  });

  it("adds nothing at all to a design that ships no lines", async () => {
    const cfg = await buildConfig("mum_garden", { to: "Mumma", voice: "hi" });
    expect(cfg.voiceLang).toBeUndefined();
  });

  it("offers the choice in the builder exactly where lines exist", () => {
    // The builder reads this flag, the renderer reads the config. They are
    // two different sources and this is the seam where they can drift.
    for (const [key, spec] of Object.entries(TEMPLATES)) {
      const hasLines = readFileSync(path.join(process.cwd(), "templates", spec.dir, "config.js"), "utf8").includes(
        "voice:",
      );
      expect(Boolean(spec.voice), `${key}: registry flag disagrees with config.js`).toBe(hasLines);
    }
  });
});

describe("the lines themselves", () => {
  const src = readFileSync(path.join(DIR, "config.js"), "utf8");

  it("ships all three scripts, including the fallback", () => {
    for (const k of ["en:", "hi:", "hinglish:"]) expect(src).toContain(k);
  });

  it("covers every moment the guidance claims to cover", async () => {
    const cfg = await buildConfig("his_birthday_candlelit", { to: "Aarav" });
    const voice = cfg.voice as Record<string, Record<string, string>>;
    const moments = ["enable", "stop", "cover", "reasons", "cake", "wish", "gift", "letter"];
    for (const script of ["en", "hi", "hinglish"]) {
      for (const m of moments) {
        expect(voice[script]?.[m], `${script}.${m} is missing`).toBeTruthy();
      }
    }
  });

  it("keeps every line short enough that Chrome will not cut it off", async () => {
    const cfg = await buildConfig("his_birthday_candlelit", { to: "Aarav" });
    const voice = cfg.voice as Record<string, Record<string, string>>;
    for (const [script, lines] of Object.entries(voice)) {
      for (const [k, text] of Object.entries(lines)) {
        expect(text.length, `${script}.${k} is ${text.length} characters`).toBeLessThan(170);
      }
    }
  });

  it("writes the Hindi in Devanagari and the fallback in Latin", async () => {
    const cfg = await buildConfig("his_birthday_candlelit", { to: "Aarav" });
    const voice = cfg.voice as Record<string, Record<string, string>>;
    // The fallback exists precisely because an English voice cannot read
    // Devanagari, so a stray Devanagari character in it defeats the point.
    expect(/[ऀ-ॿ]/.test(voice.hi!.cake!)).toBe(true);
    for (const text of Object.values(voice.hinglish!)) {
      expect(/[ऀ-ॿ]/.test(text), `"${text}" is not Latin script`).toBe(false);
    }
  });
});

describe("the voice script itself", () => {
  const js = readFileSync(path.join(DIR, "voice.js"), "utf8");

  it("never speaks without being asked", () => {
    // No autoplay, no timer that starts talking: the only route to speech is
    // a click handler. If this ever changes, it ships a gift that shouts.
    expect(js).toContain('toggle.addEventListener("click"');
    expect(/speak\s*\(/.test(js)).toBe(true);
    expect(js).not.toMatch(/autoplay/i);
  });

  it("leaves the gift alone when the gift was not bought with a voice", () => {
    expect(js).toContain('if (WANT !== "hi" && WANT !== "en") return;');
  });

  it("stops talking when the tab goes away", () => {
    expect(js).toContain('"visibilitychange"');
    expect(js).toContain('"pagehide"');
  });

  it("does not reach into the template's own script", () => {
    // The microsite's logic lives in closures inside script.js. This file
    // follows the hash and the DOM instead, so deleting it changes nothing.
    expect(js).toContain("MutationObserver");
    expect(js).toContain('"hashchange"');
    expect(js).not.toContain("MICROSITE_CONFIG =");
  });
});
