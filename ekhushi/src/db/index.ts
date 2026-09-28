import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/lib/env";
import { log } from "@/lib/log";
import * as schema from "./schema";

/**
 * One pool per process. Serverless functions each open their own connections,
 * and Postgres runs out of those long before it runs out of CPU — so in
 * production DATABASE_URL must point at a pooled endpoint (PgBouncer, or the
 * provider's pooler), not directly at the database.
 */
const globalForDb = globalThis as unknown as { __pool?: Pool; __queries?: number };

export const pool =
  globalForDb.__pool ??
  new Pool({
    connectionString: env.DATABASE_URL,
    max: Number(process.env.PG_POOL_MAX ?? 10),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

if (!globalForDb.__pool) {
  globalForDb.__pool = pool;
  globalForDb.__queries = 0;
  pool.on("error", (err) => log.error({ err }, "idle postgres client error"));
}

/**
 * Counts queries for the whole process. The read path is supposed to serve a
 * published gift without touching Postgres, and this is how a test proves it
 * rather than assuming it.
 */
export function queryCount(): number {
  return globalForDb.__queries ?? 0;
}

const originalQuery = pool.query.bind(pool);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(pool as any).query = (...args: unknown[]) => {
  globalForDb.__queries = (globalForDb.__queries ?? 0) + 1;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (originalQuery as any)(...args);
};

export const db = drizzle(pool, { schema });
export { schema };
