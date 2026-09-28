import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, queryCount } from "@/db";
import { env, unfilledBusinessFields } from "@/lib/env";

export const dynamic = "force-dynamic";

/**
 * One endpoint that answers "is this deployment actually usable".
 * Container health checks read `status`; a developer reads the rest.
 */
export async function GET() {
  const started = Date.now();
  let database: "up" | "down" = "down";
  let dbError: string | undefined;

  try {
    await db.execute(sql`select 1`);
    database = "up";
  } catch (e) {
    dbError = e instanceof Error ? e.message : String(e);
  }

  const placeholders = unfilledBusinessFields();

  return NextResponse.json(
    {
      status: database === "up" ? "ok" : "degraded",
      database,
      dbError,
      dbLatencyMs: Date.now() - started,
      queries: queryCount(),
      paymentsMode: env.PAYMENTS_MODE,
      // Razorpay activation fails if these are still bracketed placeholders,
      // so the health check says so rather than letting it be discovered late.
      unfilledBusinessFields: placeholders,
      activationReady: placeholders.length === 0,
      uptimeSec: Math.round(process.uptime()),
    },
    { status: database === "up" ? 200 : 503 },
  );
}
