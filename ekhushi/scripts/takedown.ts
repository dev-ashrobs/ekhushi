/**
 * Take a gift offline, or put it back.
 *
 *   npm run takedown -- <slug> --reason "court order ref 123"
 *   npm run takedown -- <slug> --reason "..." --delete-photo
 *   npm run takedown -- <slug> --restore
 *   npm run takedown -- --list
 *
 * A plain takedown is reversible: it changes the gift's status, which stops
 * it being served, and --restore puts it back. --delete-photo is not: it
 * erases the uploaded image from the database. Use it when the picture is
 * the complaint — a photo of someone who did not agree to be online, or one
 * that should never have been uploaded. Restoring afterwards brings back the
 * words and the design, without the photograph.
 *
 * Deliberately a script and not a web page. An admin panel is a login, a
 * session, a permissions model and a permanent target on the internet; a
 * command run from your own machine against the database is none of those.
 * The Terms promise to remove unlawful content and the IT Rules put a clock
 * on it — this is the thing that lets you keep that promise at 11pm.
 */
import { desc, eq } from "drizzle-orm";
import { db, pool, schema } from "@/db";
import { photos } from "@/lib/photo-store";
import { audit } from "@/lib/publish";

/**
 * revalidateTag only works inside a request, so a script cannot clear the
 * cache itself. It asks the running site to do it instead. If that is not
 * reachable, the one-hour cache ceiling is the backstop — which is exactly
 * why that ceiling exists.
 */
async function purgeLive(slug: string): Promise<boolean> {
  const base = process.env.NEXT_PUBLIC_SITE_URL;
  const secret = process.env.CRON_SECRET;
  if (!base || !secret) return false;
  try {
    const res = await fetch(new URL("/api/admin/purge", base), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${secret}` },
      body: JSON.stringify({ slug }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith("--"));
const flag = (n: string) => args.includes(`--${n}`);
const value = (n: string) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : undefined;
};

async function list() {
  const rows = await db
    .select({ action: schema.auditLog.action, subject: schema.auditLog.subject, reason: schema.auditLog.reason, at: schema.auditLog.at })
    .from(schema.auditLog)
    .orderBy(desc(schema.auditLog.at))
    .limit(30);
  if (!rows.length) return process.stdout.write("no audit entries yet\n");
  for (const r of rows) {
    process.stdout.write(`${r.at.toISOString()}  ${r.action.padEnd(18)} ${r.subject}  ${r.reason ?? ""}\n`);
  }
}

async function main() {
  if (flag("list")) {
    await list();
    await pool.end();
    return;
  }

  if (!slug) {
    process.stderr.write('usage: npm run takedown -- <slug> --reason "why"  |  --restore  |  --list\n');
    process.exit(1);
  }

  const [gift] = await db.select().from(schema.gifts).where(eq(schema.gifts.slug, slug));
  if (!gift) {
    process.stderr.write(`no gift with slug ${slug}\n`);
    process.exit(1);
  }

  const restore = flag("restore");
  const reason = value("reason") ?? (restore ? "restored" : undefined);

  if (!restore && !reason) {
    process.stderr.write('a --reason is required. It goes in the permanent record.\n');
    process.exit(1);
  }

  await db
    .update(schema.gifts)
    .set({ status: restore ? "live" : "taken_down", updatedAt: new Date() })
    .where(eq(schema.gifts.id, gift.id));

  let photosDeleted = 0;
  if (flag("delete-photo")) {
    photosDeleted = await photos.deleteForGift(gift.id);
    // The gift's content still names a photo id that no longer resolves. The
    // renderer treats a missing photo as no photo, and the template's own
    // script removes the frame if the image fails to load, so the page comes
    // back looking exactly like a gift that never had one.
  }

  // The record is written before the cache is touched. A purge that fails
  // must never cost us the evidence that the takedown happened.
  await audit({
    action: restore ? "gift.restored" : "gift.taken_down",
    subject: slug,
    actor: process.env.USER ?? "operator",
    reason,
    detail: { giftId: gift.id, previousStatus: gift.status, photosDeleted },
  });

  process.stdout.write(`${restore ? "restored" : "taken down"}: ${slug}\nrecorded in the audit log.\n`);
  if (photosDeleted) process.stdout.write(`photograph deleted (${photosDeleted} file). This cannot be undone.\n`);
  await pool.end();

  const purged = await purgeLive(slug);
  process.stdout.write(
    purged
      ? "cache cleared — the change is live now.\n"
      : "cache not cleared from here; the page stops serving within the hour.\n" +
          "   to make it immediate, set CRON_SECRET and NEXT_PUBLIC_SITE_URL in .env.local\n",
  );
}

main().catch((e) => {
  process.stderr.write(`takedown failed: ${e?.message ?? e}\n`);
  process.exit(1);
});
