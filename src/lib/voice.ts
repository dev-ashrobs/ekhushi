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

/**
 * Whether the gift should be read by a woman's voice or a man's.
 *
 * A PREFERENCE, not a guarantee, and the distinction matters. The voices
 * belong to the device that opens the gift, not to us — the Web Speech API
 * offers whatever the recipient's phone has installed, and it has no gender
 * field at all, so this is matched against the names of the voices that
 * actually ship on Android, iOS, Windows and macOS. A phone with only one
 * Hindi voice gets that one whatever was chosen here.
 *
 * Which is why there is no "no preference" option and no way for this to
 * fail visibly: it tips the ranking, and the gift still speaks either way.
 */
export type VoiceGender = "f" | "m";

/** Most of these gifts are read in a woman's voice, so it leads. */
export const DEFAULT_VOICE_GENDER: VoiceGender = "f";

export const VOICE_GENDERS: { id: VoiceGender; label: string; sub: string }[] = [
  { id: "f", label: "Zanana", sub: "A woman's voice" },
  { id: "m", label: "Mardana", sub: "A man's voice" },
];

export function voiceGender(raw: unknown): VoiceGender {
  return raw === "m" ? "m" : DEFAULT_VOICE_GENDER;
}

export function voiceGenderLabel(raw: unknown): string {
  return voiceGender(raw) === "m" ? "Mardana" : "Zanana";
}
