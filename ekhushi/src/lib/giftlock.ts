import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { env } from "./env";

/**
 * Optional password on a published gift.
 *
 * The password itself is never stored and never goes in the draft: only a
 * scrypt hash, on the gift row. The unlock cookie is an HMAC over the slug and
 * that hash, so changing the password invalidates every cookie already issued,
 * and a cookie minted for one gift is worthless on another.
 */

const N = 16384;
const KEYLEN = 32;

export function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  const key = scryptSync(plain, salt, KEYLEN, { N }).toString("hex");
  return `scrypt$${salt}$${key}`;
}

export function verifyPassword(plain: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, keyHex] = parts as [string, string, string];
  let expected: Buffer;
  try {
    expected = Buffer.from(keyHex, "hex");
  } catch {
    return false;
  }
  const actual = scryptSync(plain, salt, KEYLEN, { N });
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

/** Pure, so the rule can be tested without re-initialising the environment. */
export function secretUsable(secret: string): boolean {
  return secret.length >= 16;
}

/** Password locking needs a server secret; without one the feature stays off. */
export function lockingAvailable(): boolean {
  return secretUsable(env.APP_SECRET);
}

export function unlockCookieName(slug: string): string {
  return `gl_${slug}`;
}

export function unlockToken(slug: string, passwordHash: string): string {
  return createHmac("sha256", env.APP_SECRET).update(`${slug}|${passwordHash}`).digest("hex");
}

export function unlockTokenValid(slug: string, passwordHash: string, presented: string | undefined): boolean {
  if (!presented || !lockingAvailable()) return false;
  const expected = unlockToken(slug, passwordHash);
  if (expected.length !== presented.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(presented));
}
