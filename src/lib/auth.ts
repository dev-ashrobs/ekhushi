import { randomBytes } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { db, schema } from "@/db";
import { readAnonId } from "./anon";
import { env } from "./env";
import { log } from "./log";

export const SESSION_COOKIE = "ek_session";
const SESSION_DAYS = 60;

export type Account = {
  id: string;
  name: string;
  email: string;
  /** Two letters for the button in the corner. */
  initials: string;
  isAdmin: boolean;
};

/**
 * Who is signed in, or null.
 *
 * The cookie holds an opaque 256-bit token that is only meaningful as a row
 * in `sessions` — there is nothing in it to forge and nothing to decode, so
 * it needs no signing. Revoking a session is deleting that row, which a
 * signed self-describing cookie could not offer.
 */
export async function currentUser(): Promise<Account | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const [row] = await db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        expiresAt: schema.sessions.expiresAt,
      })
      .from(schema.sessions)
      .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
      .where(eq(schema.sessions.id, token));

    if (!row || row.expiresAt.getTime() <= Date.now()) return null;
    return toAccount(row.id, row.name, row.email);
  } catch (e) {
    // A database blip must not look like "signed out and lost your work".
    // It does mean the caller treats them as a guest for this request, which
    // is the safe direction — nothing is published without a real session.
    log.error({ err: e }, "could not read the session");
    return null;
  }
}

export function toAccount(id: string, name: string | null, email: string | null): Account {
  const address = (email ?? "").trim();
  const display = pickDisplayName(name, address);
  return {
    id,
    name: display,
    email: address,
    initials: initialsOf(display),
    isAdmin: isAdminEmail(address),
  };
}

/** A name only counts if it has an actual letter or digit in it. */
function hasContent(s: string): boolean {
  return /[\p{L}\p{N}]/u.test(s);
}

function pickDisplayName(name: string | null, email: string): string {
  const given = (name ?? "").trim();
  if (hasContent(given)) return given;
  const local = email.split("@")[0] ?? "";
  return hasContent(local) ? local : "You";
}

/**
 * Two letters for the button in the corner.
 *
 * Combining marks are kept while splitting into words and dropped only when
 * taking the letter. Without that, an Indian name comes apart: the vowel
 * signs in "आयुष शर्मा" are marks rather than letters, so stripping them as
 * punctuation turns two words into five and the initials into nonsense. This
 * app's customers are mostly people with exactly these names.
 */
function initialsOf(source: string): string {
  const words = source
    .replace(/[^\p{L}\p{N}\p{M} ]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(hasContent);
  if (!words.length) return "?";

  const letter = (w: string) => {
    const m = w.match(/[\p{L}\p{N}]/u);
    return m ? m[0] : "";
  };
  if (words.length === 1) {
    // One word: two characters read better than one, and slicing a
    // Devanagari consonant plus its vowel sign is still a legible pair.
    return Array.from(words[0]!).slice(0, 2).join("").toUpperCase();
  }
  return (letter(words[0]!) + letter(words[words.length - 1]!)).toUpperCase();
}

/**
 * Admins are named by email in the environment, not by a column.
 *
 * A database flag can be flipped by anything with write access to the
 * database; this can only be changed by someone who can already change the
 * deployment. It also means there is no "make me an admin" code path to find.
 */
export function isAdminEmail(email: string): boolean {
  if (!email) return false;
  const allowed = env.ADMIN_EMAILS.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return allowed.includes(email.toLowerCase());
}

/**
 * Finds or creates the person behind a Google identity, starts a session, and
 * hands over anything they built before signing in.
 *
 * Matched on Google's `sub`, never on the email: an email address can be
 * given up and reassigned, and matching on it would eventually hand one
 * person's gifts to another.
 */
export async function signInWithGoogle(identity: {
  sub: string;
  email: string;
  name: string;
}): Promise<Account> {
  const now = new Date();

  const [user] = await db
    .insert(schema.users)
    .values({ googleSub: identity.sub, email: identity.email, name: identity.name, lastLoginAt: now })
    .onConflictDoUpdate({
      target: schema.users.googleSub,
      set: { email: identity.email, name: identity.name, lastLoginAt: now },
    })
    .returning({ id: schema.users.id, name: schema.users.name, email: schema.users.email });

  await startSession(user!.id);
  await claimAnonymousWork(user!.id);

  return toAccount(user!.id, user!.name, user!.email);
}

export async function startSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.insert(schema.sessions).values({ id: token, userId, expiresAt });

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // Keyed to the deployment's real scheme, not NODE_ENV — `next start`
    // reports production even over plain HTTP, and a Secure cookie there is
    // set and never sent back, so the session silently does not exist.
    secure: env.NEXT_PUBLIC_SITE_URL.startsWith("https://"),
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
}

export async function signOut(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  // Delete the row first: a cookie cleared in a browser we cannot reach is
  // not a sign-out, and the row is the thing that actually grants access.
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.id, token)).catch(() => undefined);
  jar.delete(SESSION_COOKIE);
}

/**
 * Everything built before signing in becomes theirs.
 *
 * Someone writes a gift, then is asked to sign in to publish it. Without
 * this, they come back to an account with nothing in it and their draft
 * belonging to a cookie. Only unclaimed rows are touched, so signing in on a
 * shared phone cannot take over work already owned by someone else.
 */
export async function claimAnonymousWork(userId: string): Promise<void> {
  const anon = await readAnonId();
  if (!anon) return;

  try {
    await db
      .update(schema.drafts)
      .set({ userId })
      .where(and(eq(schema.drafts.anonId, anon), isNull(schema.drafts.userId)));

    const gifts = await db
      .update(schema.gifts)
      .set({ ownerId: userId })
      .where(and(eq(schema.gifts.anonId, anon), isNull(schema.gifts.ownerId)))
      .returning({ id: schema.gifts.id });

    if (gifts.length) {
      await db.execute(sql`
        update orders set user_id = ${userId}
        where user_id is null
          and gift_id in (select id from gifts where owner_id = ${userId})
      `);
    }
  } catch (e) {
    log.error({ err: e }, "could not claim anonymous work for this account");
  }
}
