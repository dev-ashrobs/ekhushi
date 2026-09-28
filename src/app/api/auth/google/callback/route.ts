import { cookies } from "next/headers";
import { signInWithGoogle } from "@/lib/auth";
import { HANDSHAKE_COOKIE, safeNext } from "@/lib/auth-flow";
import { env } from "@/lib/env";
import { exchangeCode, GoogleAuthError } from "@/lib/google";
import { requestLogger } from "@/lib/log";

export const dynamic = "force-dynamic";

function back(path: string): Response {
  return Response.redirect(new URL(path, env.NEXT_PUBLIC_SITE_URL), 303);
}

export async function GET(req: Request) {
  const log = requestLogger("GET /api/auth/google/callback");
  const params = new URL(req.url).searchParams;
  const jar = await cookies();
  const raw = jar.get(HANDSHAKE_COOKIE)?.value;
  jar.delete(HANDSHAKE_COOKIE);

  // Someone pressing "Cancel" on Google's screen is not an error worth a page.
  if (params.get("error")) return back("/?signin=cancelled");
  if (!raw) return back("/?signin=expired");

  let handshake: { state: string; verifier: string; nonce: string; next: string };
  try {
    handshake = JSON.parse(raw);
  } catch {
    return back("/?signin=expired");
  }

  // The state we issued, round-tripped. A mismatch means this callback was
  // not started by this browser, which is the whole point of the value.
  if (!params.get("state") || params.get("state") !== handshake.state) {
    log.warn("sign-in state did not match");
    return back("/?signin=failed");
  }

  const code = params.get("code");
  if (!code) return back("/?signin=failed");

  try {
    const identity = await exchangeCode(code, handshake);
    const account = await signInWithGoogle(identity);
    log.info({ userId: account.id }, "signed in");
    return back(safeNext(handshake.next));
  } catch (e) {
    if (e instanceof GoogleAuthError) {
      log.warn({ msg: e.message }, "sign-in refused");
      return back("/?signin=failed");
    }
    log.error({ err: e }, "sign-in blew up");
    return back("/?signin=failed");
  }
}
