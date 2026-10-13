/**
 * Runs during `npm run build` so a deploy needs no terminal.
 *
 * Migrations are idempotent (drizzle tracks what it has applied) and the seed
 * upserts, so running this on every deploy is safe. It skips silently when
 * there is no DATABASE_URL, which is what lets a build succeed locally or in a
 * preview environment that has no database attached.
 */
import { notInArray } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";

async function main() {
  if (!process.env.DATABASE_URL) {
    process.stdout.write("deploy-db: no DATABASE_URL, skipping migrations\n");
    return;
  }
  if (process.env.SKIP_DB_DEPLOY === "1") {
    process.stdout.write("deploy-db: SKIP_DB_DEPLOY=1, skipping\n");
    return;
  }

  const { db, pool, schema } = await import("@/db");
  const { PLANS } = await import("@/lib/plans");

  await migrate(db, { migrationsFolder: "./drizzle" });
  process.stdout.write("deploy-db: migrations applied\n");

  for (const p of PLANS) {
    await db
      .insert(schema.plans)
      .values({ id: p.id, name: p.name, amountPaise: p.amountPaise, daysLive: p.daysLive, liveUntil: p.liveUntil ? new Date(p.liveUntil) : null })
      .onConflictDoUpdate({
        target: schema.plans.id,
        set: { name: p.name, amountPaise: p.amountPaise, daysLive: p.daysLive, liveUntil: p.liveUntil ? new Date(p.liveUntil) : null },
      });
  }

  /* Plans that no longer exist in code are retired, never deleted: old orders
     point at them by foreign key, and an invoice has to keep naming what was
     actually sold. Marking them inactive is what takes them out of the shop
     while leaving the history intact. */
  const live = PLANS.map((p) => p.id);
  const retired = await db
    .update(schema.plans)
    .set({ active: "no" })
    .where(notInArray(schema.plans.id, live))
    .returning({ id: schema.plans.id });
  process.stdout.write(`deploy-db: ${PLANS.length} plans in place, ${retired.length} retired\n`);
  await pool.end();
}

main().catch((e) => {
  process.stderr.write(`deploy-db failed: ${e?.message ?? e}\n`);
  process.exit(1);
});
