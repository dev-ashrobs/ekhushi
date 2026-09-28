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

/** Human-quotable order reference. Not a security token. */
export function orderRef(): string {
  return "EK-" + String(randomInt(100000, 1000000));
}

export function anonId(): string {
  return randomBytes(16).toString("hex");
}
