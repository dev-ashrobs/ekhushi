import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { log } from "@/lib/log";
import { runAllJobs } from "@/lib/jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Scheduled by the host (Vercel Cron, or any scheduler hitting this URL).
 * Guarded by a shared secret because it is a public endpoint that deletes
 * things.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 500 });
  }
  if (req.headers.get("authorization") !== `Bearer ${secret}`) {
    log.warn("cron called without a valid secret");
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const results = await runAllJobs();
  return NextResponse.json({ ok: true, mode: env.PAYMENTS_MODE, results });
}
