import { notInArray } from "drizzle-orm";
import { db, pool, schema } from "@/db";
import { PLANS } from "@/lib/plans";

/**
 * Plans live in the database because the order endpoint reads the price from
 * there, never from the request. This keeps that table in step with the code.
 */
async function main() {
  for (const p of PLANS) {
    await db
      .insert(schema.plans)
      .values({ id: p.id, name: p.name, amountPaise: p.amountPaise, daysLive: p.daysLive })
      .onConflictDoUpdate({
        target: schema.plans.id,
        set: { name: p.name, amountPaise: p.amountPaise, daysLive: p.daysLive },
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
  process.stdout.write(`seeded ${PLANS.length} plans, retired ${retired.length}\n`);
  await pool.end();
}
main().catch((e) => {
  process.stderr.write(`seed failed: ${e?.message ?? e}\n`);
  process.exit(1);
});
