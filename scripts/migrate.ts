import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db, pool } from "@/db";

async function main() {
  await migrate(db, { migrationsFolder: "./drizzle" });
  process.stdout.write("migrations applied\n");
  await pool.end();
}
main().catch((e) => {
  process.stderr.write(`migrate failed: ${e?.message ?? e}\n`);
  process.exit(1);
});
