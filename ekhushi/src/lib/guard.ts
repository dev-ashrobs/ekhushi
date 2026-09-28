import { env } from "./env";
import { badRequest, forbidden } from "./errors";

/**
 * Same-origin check for anything that changes state.
 *
 * SameSite=Lax cookies already stop a cross-site form or fetch from carrying
 * the session, so this is a second lock on the same door. Second locks are
 * cheap, and the first one depends on every browser behaving — including the
 * ones people in India actually use, some of which are years behind.
 *
 * The Razorpay webhook is exempt by design: a server-to-server call has no
 * Origin header, and it is authenticated by its signature instead.
 */
export function assertSameOrigin(req: Request): void {
  const origin = req.headers.get("origin");
  if (!origin) {
    // No Origin at all: a same-origin GET-like navigation or a non-browser
    // client. Browsers always send it on cross-origin POST, which is the case
    // this guard exists for.
    return;
  }

  const allowed = new Set<string>([env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")]);
  const host = req.headers.get("host");
  if (host) {
    allowed.add(`https://${host}`);
    allowed.add(`http://${host}`);
  }

  if (!allowed.has(origin.replace(/\/$/, ""))) {
    throw forbidden("Cross-site request refused.");
  }
}

/**
 * Reads a JSON body with a hard ceiling.
 *
 * Without one, a single request can hand the server a body big enough to
 * exhaust its memory, and a draft can quietly become megabytes of stored
 * junk. Checking Content-Length is not enough on its own — it can lie — so
 * the decoded text is measured too.
 */
export async function readJson(req: Request, maxBytes = 128 * 1024): Promise<unknown> {
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw badRequest(`That's too large. The limit is ${Math.floor(maxBytes / 1024)} KB.`);
  }

  const text = await req.text();
  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    throw badRequest(`That's too large. The limit is ${Math.floor(maxBytes / 1024)} KB.`);
  }

  try {
    return JSON.parse(text);
  } catch {
    throw badRequest("Body is not valid JSON.");
  }
}
