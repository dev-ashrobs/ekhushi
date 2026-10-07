import { randomBytes, randomInt } from "node:crypto";

const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

/**
 * 128 bits of randomness, base62. The privacy policy tells customers that gift
 * links cannot be guessed; this is the line of code that has to make that true.
 */
export function giftSlug(bytes = 16): string {
  let n = BigInt("0x" + randomBytes(bytes).toString("hex"));
  let out = "";
  const base = BigInt(62);
  while (n > 0n) {
    out = ALPHABET[Number(n % base)] + out;
    n /= base;
  }
  return out.padStart(Math.ceil((bytes * 8) / Math.log2(62)), "0");
}

/**
 * Human-quotable order reference. Not a security token.
 *
 * Ten digits, not six. `orders.ref` is UNIQUE, so a collision is not a
 * cosmetic duplicate — the insert fails and the customer gets an error at
 * the end of checkout. Six digits is 900,000 values, and by the birthday
 * bound that starts colliding in earnest around a thousand orders: perhaps
 * a third of a chance of at least one failed checkout by then, rising from
 * there. This showed up as a real 500 once the test suite started placing
 * orders in bulk, which is a fair imitation of a good week.
 *
 * Ten digits moves that out past any volume this site will see, and the
 * caller retries on top of it. Still readable over the phone in pairs, and
 * the EK- prefix and digits-only shape are unchanged.
 */
export function orderRef(): string {
  return "EK-" + String(randomInt(1_000_000_000, 10_000_000_000));
}

/**
 * Runs an insert with a fresh order reference, retrying if that reference is
 * already taken.
 *
 * The width above makes a collision very unlikely; this makes it harmless.
 * Postgres reports a unique-constraint breach as SQLSTATE 23505, and the only
 * unique column on `orders` that is generated rather than supplied is `ref` —
 * so a 23505 here means "try another number", and a handful of attempts is
 * past any realistic chance of failing again. Anything that is not 23505 is
 * rethrown untouched: a database that is actually unwell must not be retried
 * into looking like a reference clash.
 */
export async function withOrderRef<T>(
  insert: (ref: string) => Promise<T>,
  /**
   * A reference already issued elsewhere, used for the first attempt. The
   * paid path passes the receipt it has already given Razorpay, so the happy
   * case stores exactly the number Razorpay was told.
   */
  first?: string,
  attempts = 5,
): Promise<T> {
  let last: unknown;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await insert(i === 0 && first ? first : orderRef());
    } catch (e) {
      if (!isUniqueViolation(e)) throw e;
      last = e;
    }
  }
  throw last;
}

function isUniqueViolation(e: unknown): boolean {
  // Drizzle wraps the driver error, so the code can be a level down.
  for (const candidate of [e, (e as { cause?: unknown })?.cause]) {
    if (candidate && typeof candidate === "object" && (candidate as { code?: string }).code === "23505") {
      return true;
    }
  }
  return false;
}

export function anonId(): string {
  return randomBytes(16).toString("hex");
}
