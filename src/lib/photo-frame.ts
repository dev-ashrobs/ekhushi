/**
 * The shape of the one photograph, per template.
 *
 * Each design frames its photo differently — a 3:2 panorama for the couple's
 * anniversary, an oval locket for mum, a square for a sister. The builder has
 * to show the *same* frame the microsite will use, because the thing that
 * actually goes wrong is a portrait photograph dropped into a landscape frame:
 * a centred crop keeps the clothes and loses the face.
 *
 * These values are a copy of what each template's stylesheet says, so a test
 * reads the CSS and fails if the two ever drift. A preview that lies is worse
 * than no preview, since it is approved rather than ignored.
 */
export type PhotoFrame = {
  /** As written in CSS, e.g. "4 / 3". */
  aspect: string;
  /** mum-garden crops to an oval; the preview has to as well. */
  round?: boolean;
};

export const PHOTO_FRAMES: Record<string, PhotoFrame> = {
  her_birthday_blush: { aspect: "4 / 3" },
  his_birthday_candlelit: { aspect: "4 / 3" },
  couple_anniversary: { aspect: "3 / 2" },
  mum_garden: { aspect: "4 / 5", round: true },
  dad_comic: { aspect: "4 / 3" },
  both_parents_crayon: { aspect: "4 / 3" },
  parents_anniversary: { aspect: "3 / 4" },
  brother_gully: { aspect: "4 / 3" },
  sister_mehendi: { aspect: "1 / 1" },
  festival_dussehra: { aspect: "1 / 1", round: true },
  festival_chhath: { aspect: "1 / 1", round: true },
  special_her_subah: { aspect: "4 / 3" },
  special_him_chhat: { aspect: "4 / 3" },
  surprise_dabba: { aspect: "4 / 3" },
};

export function photoFrame(templateKey: string): PhotoFrame {
  return PHOTO_FRAMES[templateKey] ?? { aspect: "4 / 3" };
}

/**
 * Where the crop sits when nobody has said otherwise.
 *
 * Not the centre. People photograph people with the head near the top of the
 * frame, so centring a tall photograph inside a wide one reliably decapitates
 * the subject. Biasing upward costs nothing on a photo that would have been
 * fine and rescues the common case.
 */
export const DEFAULT_FOCUS = "50 32";

/** Clamped to the frame; anything unparseable falls back to the default. */
export function parseFocus(raw: unknown): { x: number; y: number } {
  const text = typeof raw === "string" && raw.trim() ? raw : DEFAULT_FOCUS;
  const [a, b] = text.split(/[\s,]+/);
  const x = Number(a);
  const y = Number(b);
  const ok = (n: number) => Number.isFinite(n) && n >= 0 && n <= 100;
  if (!ok(x) || !ok(y)) {
    const [dx, dy] = DEFAULT_FOCUS.split(" ").map(Number);
    return { x: dx!, y: dy! };
  }
  return { x: Math.round(x), y: Math.round(y) };
}

/** What goes into `object-position`. */
export function focusToCss(raw: unknown): string {
  const { x, y } = parseFocus(raw);
  return `${x}% ${y}%`;
}

export function formatFocus(x: number, y: number): string {
  const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));
  return `${clamp(x)} ${clamp(y)}`;
}
