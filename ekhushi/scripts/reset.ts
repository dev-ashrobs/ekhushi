import { sql } from "drizzle-orm";
import { db, pool } from "@/db";

/** Local only. Drops everything and leaves you ready to migrate again. */
async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("refusing to reset in production");
  await db.execute(sql`drop schema public cascade; create schema public;`);
  process.stdout.write("schema dropped. run: npm run db:migrate && npm run db:seed\n");
  await pool.end();
}
main().catch((e) => {
  process.stderr.write(`reset failed: ${e?.message ?? e}\n`);
  process.exit(1);
});
