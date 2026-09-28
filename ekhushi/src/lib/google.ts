import { createHash, randomBytes } from "node:crypto";
import { env } from "./env";

/**
 * Sign in with Google, by hand, in about a hundred lines.
 *
 * WHY NOT A LIBRARY
 * An auth library would bring its own configuration surface, its own database
 * adapter and its own release cadence into a project that takes payments and
 * has six runtime dependencies. The flow below is the whole of OpenID Connect
 * that this app uses, it is readable end to end, and nothing in it can be
 * changed by an update nobody reviewed.
 *
 * WHY THERE IS NO SIGNATURE CHECK ON THE ID TOKEN
 * The token is not read out of a browser redirect. It is fetched by our own
 * server, from Google's token endpoint, over TLS, authenticated with the
 * client secret. Google's own documentation says of exactly this case:
 *
 *   "since you are communicating directly with Google over an
 *    intermediary-free HTTPS channel and using your client secret to
 *    authenticate yourself to Google, you can be confident that the token
 *    you receive really comes from Google and is valid."
 *
 * The same page warns that a token passed on to other components must be
 * validated by them. This one never leaves this function: the claims are read
 * here and only a user id is carried onwards. The claims that cost nothing to
 * check — issuer, audience, expiry, and the nonce we sent — are checked
 * anyway, because getting one of them wrong is how an id token from a
 * different application gets accepted as one of ours.
 */

const AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);

export class GoogleAuthError extends Error {}

export function googleConfigured(): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

export function redirectUri(): string {
  return `${env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "")}/api/auth/google/callback`;
}

/** The three one-time values a sign-in attempt has to remember. */
export type Handshake = { state: string; verifier: string; nonce: string };

export function startHandshake(): Handshake {
  return {
    state: randomBytes(24).toString("base64url"),
    verifier: randomBytes(48).toString("base64url"),
    nonce: randomBytes(16).toString("base64url"),
  };
}

export function authorizeUrl(h: Handshake): string {
  const challenge = createHash("sha256").update(h.verifier).digest("base64url");
  const url = new URL(AUTH_ENDPOINT);
  url.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  url.searchParams.set("redirect_uri", redirectUri());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", h.state);
  url.searchParams.set("nonce", h.nonce);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  // Ask for an account every time rather than silently reusing the last one:
  // phones are shared, and a gift published to the wrong account is a support
  // conversation nobody enjoys.
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export type GoogleIdentity = {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
};

type IdTokenClaims = {
  iss?: string;
  aud?: string;
  exp?: number;
  nonce?: string;
  sub?: string;
  email?: string;
  email_verified?: boolean | string;
  name?: string;
  given_name?: string;
};

/** A JWT's middle segment, base64url JSON. No signature check — see the note above. */
function readClaims(idToken: string): IdTokenClaims {
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new GoogleAuthError("That sign-in response was not readable.");
  try {
    return JSON.parse(Buffer.from(parts[1]!, "base64url").toString("utf8")) as IdTokenClaims;
  } catch {
    throw new GoogleAuthError("That sign-in response was not readable.");
  }
}

export async function exchangeCode(code: string, h: Handshake): Promise<GoogleIdentity> {
  if (!googleConfigured()) throw new GoogleAuthError("Signing in is not set up on this site yet.");

  const res = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri(),
      grant_type: "authorization_code",
      code_verifier: h.verifier,
    }),
  });

  if (!res.ok) throw new GoogleAuthError("Google refused that sign-in. Please try again.");
  const body = (await res.json()) as { id_token?: string };
  if (!body.id_token) throw new GoogleAuthError("Google did not return an identity.");

  const c = readClaims(body.id_token);

  if (!c.iss || !ISSUERS.has(c.iss)) throw new GoogleAuthError("That token was not issued by Google.");
  if (c.aud !== env.GOOGLE_CLIENT_ID) throw new GoogleAuthError("That token was issued for a different app.");
  if (!c.exp || c.exp * 1000 <= Date.now()) throw new GoogleAuthError("That sign-in expired. Please try again.");
  // The nonce we generated, round-tripped through Google. Its absence or
  // mismatch means this response belongs to a different attempt.
  if (c.nonce !== h.nonce) throw new GoogleAuthError("That sign-in did not match. Please try again.");
  if (!c.sub) throw new GoogleAuthError("Google did not return an account id.");

  const verified = c.email_verified === true || c.email_verified === "true";
  if (!c.email || !verified) {
    throw new GoogleAuthError("That Google account has no confirmed email address.");
  }

  return {
    sub: c.sub,
    email: c.email.toLowerCase(),
    emailVerified: true,
    name: (c.name || c.given_name || c.email.split("@")[0] || "").slice(0, 120),
  };
}
