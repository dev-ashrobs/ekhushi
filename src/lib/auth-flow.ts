export const HANDSHAKE_COOKIE = "ek_oauth";

/**
 * Where to send someone after signing in.
 *
 * Only a path on this site is ever accepted. Taking the raw parameter would
 * turn the sign-in link into an open redirect — a link that looks like ours,
 * goes through a real Google login, and lands the person on somebody else's
 * page, which is the shape of a convincing phishing flow.
 */
export function safeNext(raw: string | null | undefined): string {
  if (!raw) return "/";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}
