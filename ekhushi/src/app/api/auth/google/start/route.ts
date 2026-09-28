import { cookies } from "next/headers";
import { env } from "@/lib/env";
import { authorizeUrl, googleConfigured, startHandshake } from "@/lib/google";
import { HANDSHAKE_COOKIE, safeNext } from "@/lib/auth-flow";

export const dynamic = "force-dynamic";

/**
 * Begins a sign-in.
 *
 * The three one-time values (state, PKCE verifier, nonce) are kept in a
 * short-lived httpOnly cookie rather than in the database: they are worth
 * nothing after ten minutes, they belong to one browser, and a table of them
 * would be a table to clean up forever.
 */
export async function GET(req: Request) {
  const next = safeNext(new URL(req.url).searchParams.get("next"));

  if (!googleConfigured()) {
    return Response.redirect(new URL(`/account?error=unconfigured`, env.NEXT_PUBLIC_SITE_URL), 303);
  }

  const handshake = startHandshake();
  (await cookies()).set(HANDSHAKE_COOKIE, JSON.stringify({ ...handshake, next }), {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NEXT_PUBLIC_SITE_URL.startsWith("https://"),
    path: "/",
    maxAge: 600,
  });

  return Response.redirect(authorizeUrl(handshake), 303);
}
