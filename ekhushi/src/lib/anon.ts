import { cookies } from "next/headers";
import { env } from "./env";
import { anonId } from "./ids";

export const ANON_COOKIE = "ek_anon";

/**
 * Nobody registers to give a gift. Work is tied to an anonymous id until
 * there is a reason to have an account, and claimed on first login.
 */
export async function getOrSetAnonId(): Promise<string> {
  const jar = await cookies();
  const existing = jar.get(ANON_COOKIE)?.value;
  if (existing) return existing;

  const id = anonId();
  jar.set(ANON_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    // Keyed to the deployment's actual scheme, not to NODE_ENV. `next start`
    // sets NODE_ENV=production even when it is serving plain HTTP, and a
    // Secure cookie is then set and never sent back — the session silently
    // does not exist. This bit me in the e2e run, which is where it should be
    // caught rather than on a staging box.
    secure: env.NEXT_PUBLIC_SITE_URL.startsWith("https://"),
    path: "/",
    maxAge: 60 * 60 * 24 * 90, // matches the 90-day draft retention promise
  });
  return id;
}

export async function readAnonId(): Promise<string | undefined> {
  return (await cookies()).get(ANON_COOKIE)?.value;
}
