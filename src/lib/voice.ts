/**
 * Which language a gift speaks in.
 *
 * Every gift speaks. The buyer is not asked whether — only which, Hindi or
 * English — and the person who opens it hears the first line without having
 * to find a button. There is a speaker on the page to mute it.
 *
 * There is no "off" value on purpose. An unrecognised or missing setting —
 * a stale draft, a gift made before this was decided — falls back to the
 * default language rather than to silence, because silence is no longer one
 * of the options this product offers.
 */
export type VoiceLang = "hi" | "en";

/** Hindi first, and the default: most of this site's gifts are sent in it. */
export const DEFAULT_VOICE_LANG: VoiceLang = "hi";

export const VOICE_CHOICES: { id: VoiceLang; label: string; sub: string }[] = [
  { id: "hi", label: "हिंदी", sub: "Hindi" },
  { id: "en", label: "English", sub: "English" },
];

export function voiceLang(raw: unknown): VoiceLang {
  return raw === "en" ? "en" : DEFAULT_VOICE_LANG;
}

export function voiceLabel(raw: unknown): string {
  return voiceLang(raw) === "hi" ? "Hindi" : "English";
}
