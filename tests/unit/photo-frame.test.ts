import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_FOCUS, PHOTO_FRAMES, focusToCss, parseFocus, formatFocus } from "@/lib/photo-frame";
import { TEMPLATES } from "@/templates/registry";

/**
 * The builder draws the photo frame from PHOTO_FRAMES; the published gift
 * draws it from the template's own stylesheet. If those two disagree, someone
 * approves one crop and their mother receives another — which is exactly the
 * bug this feature exists to fix, reintroduced quietly.
 *
 * So the test reads the CSS rather than trusting the table.
 */
function frameFromCss(dir: string): { aspect: string; round: boolean } {
  const css = readFileSync(path.join(process.cwd(), "templates", dir, "styles.css"), "utf8");
  // Later rules win, so take the last block that mentions each property.
  const blocks = [...css.matchAll(/\.ek-photo--cover\s*\{([^}]*)\}/g)].map((m) => m[1]!);
  let aspect = "4 / 3";
  let round = false;
  for (const b of blocks) {
    const a = b.match(/aspect-ratio:\s*([^;]+)/);
    if (a) aspect = a[1]!.trim();
    const r = b.match(/border-radius:\s*([^;]+)/);
    if (r) round = r[1]!.trim() === "50%";
  }
  return { aspect, round };
}

const norm = (s: string) => s.replace(/\s+/g, "");

describe("the preview frame matches the published frame", () => {
  for (const [key, spec] of Object.entries(TEMPLATES)) {
    it(`${key} is framed the same in the builder and the gift`, () => {
      const declared = PHOTO_FRAMES[key];
      expect(declared, `PHOTO_FRAMES is missing ${key}`).toBeDefined();

      const actual = frameFromCss(spec.dir);
      expect(norm(declared!.aspect)).toBe(norm(actual.aspect));
      expect(Boolean(declared!.round)).toBe(actual.round);
    });
  }

  it("covers every template that takes a photograph", () => {
    const withPhotos = Object.entries(TEMPLATES)
      .filter(([, s]) => s.photoKey)
      .map(([k]) => k);
    expect(Object.keys(PHOTO_FRAMES).sort()).toEqual(withPhotos.sort());
  });
});

describe("where the crop sits", () => {
  it("defaults above centre, because faces are near the top", () => {
    const { x, y } = parseFocus(undefined);
    expect(x).toBe(50);
    expect(y).toBeLessThan(50);
    expect(focusToCss(null)).toBe(`${x}% ${y}%`);
  });

  it("keeps a value somebody actually chose", () => {
    expect(parseFocus("20 80")).toEqual({ x: 20, y: 80 });
    expect(focusToCss("20 80")).toBe("20% 80%");
  });

  it("refuses nonsense rather than producing broken CSS", () => {
    for (const bad of ["", "   ", "abc", "50", "-10 40", "50 140", "50;color:red", {}, 7]) {
      expect(focusToCss(bad)).toBe(focusToCss(undefined));
    }
  });

  it("clamps what the dragging produces", () => {
    expect(formatFocus(-40, 160)).toBe("0 100");
    expect(formatFocus(33.4, 66.6)).toBe("33 67");
  });

  it("round-trips the default", () => {
    const { x, y } = parseFocus(DEFAULT_FOCUS);
    expect(formatFocus(x, y)).toBe(DEFAULT_FOCUS);
  });
});
