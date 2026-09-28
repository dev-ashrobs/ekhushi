/**
 * Run the retention and reconciliation jobs from a terminal or a container
 * scheduler:  npm run jobs            (all of them)
 *             npm run jobs -- expireGifts
 */
import { pool } from "@/db";
import { JOBS, runAllJobs, runJob, type JobName } from "@/lib/jobs";

const name = process.argv[2] as JobName | undefined;

async function main() {
  if (name && !(name in JOBS)) {
    process.stderr.write(`unknown job "${name}". known: ${Object.keys(JOBS).join(", ")}\n`);
    process.exit(1);
  }
  const results = name ? [await runJob(name)] : await runAllJobs();
  for (const r of results) process.stdout.write(`${r.job}: ${r.affected}\n`);
  await pool.end();
}

main().catch((e) => {
  process.stderr.write(`jobs failed: ${e?.message ?? e}\n`);
  process.exit(1);
});
