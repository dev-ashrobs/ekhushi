import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { claimAnonymousWork, startSession, toAccount } from "@/lib/auth";
import { devLoginAllowed } from "@/lib/env";
import { apiError, badRequest, forbidden } from "@/lib/errors";
import { assertSameOrigin, readJson } from "@/lib/guard";

export const dynamic = "force-dynamic";

/**
 * Signs in as any email, with no password and no Google.
 *
 * This exists so the browser tests can exercise everything behind a session
 * without a real Google account, and it is guarded exactly like mock payment
 * settlement: off in production unless someone deliberately sets
 * ALLOW_DEV_LOGIN=1, which has no business being set on the live site.
 * On a public deployment this would be a button that logs anyone in as
 * anyone, including as an administrator.
 */
export async function POST(req: Request) {
  try {
    if (!devLoginAllowed()) throw forbidden("Not available.");
    assertSameOrigin(req);

    const body = (await readJson(req)) as { email?: string; name?: string };
    const email = (body.email ?? "").trim().toLowerCase();
    if (!email.includes("@")) throw badRequest("An email is required.");
    const name = (body.name ?? email.split("@")[0] ?? "Tester").slice(0, 120);

    const [existing] = await db.select().from(schema.users).where(eq(schema.users.email, email));
    const user =
      existing ??
      (
        await db
          .insert(schema.users)
          .values({ email, name, googleSub: `dev:${email}`, lastLoginAt: new Date() })
          .returning()
      )[0]!;

    await startSession(user.id);
    await claimAnonymousWork(user.id);

    const account = toAccount(user.id, user.name, user.email);
    return NextResponse.json(account, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return apiError(e);
  }
}
