/**
 * Whether a gift speaks, and in which language.
 *
 * The buyer chooses this once, in the builder. The person who receives the
 * gift still has to tap a button before anything is said, and can switch
 * language on the page — so this is a starting point rather than a verdict.
 *
 * Anything unrecognised means silence. A stored value that has gone stale, a
 * hand-edited draft, an older gift from before this existed: none of them
 * should end up making a stranger's phone talk.
 */
export type VoiceLang = "" | "hi" | "en";

export const VOICE_CHOICES: { id: VoiceLang; label: string; sub: string }[] = [
  { id: "", label: "Nahi chahiye", sub: "No voice" },
  { id: "hi", label: "हिंदी", sub: "Hindi" },
  { id: "en", label: "English", sub: "English" },
];

export function voiceLang(raw: unknown): VoiceLang {
  return raw === "hi" || raw === "en" ? raw : "";
}

export function voiceLabel(raw: unknown): string {
  const v = voiceLang(raw);
  if (v === "hi") return "Hindi";
  if (v === "en") return "English";
  return "Off";
}
