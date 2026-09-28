import { NextResponse } from "next/server";
import { log } from "./log";

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const badRequest = (m: string) => new AppError(400, "bad_request", m);
export const notFound = (m = "Not found") => new AppError(404, "not_found", m);
/** Not signed in. The client turns this one into "sign in to publish". */
export const unauthorized = (m = "Please sign in first.") => new AppError(401, "unauthorized", m);
export const forbidden = (m = "Forbidden") => new AppError(403, "forbidden", m);
export const conflict = (m: string) => new AppError(409, "conflict", m);
export const tooMany = (retryAfterSec: number) =>
  new AppError(429, "rate_limited", `Too many requests. Try again in ${retryAfterSec} seconds.`);

/**
 * One shape for every API error, so the client never has to guess and a log
 * line always carries the code. Unexpected errors keep their stack in the log
 * and return a generic message to the caller.
 */
export function apiError(e: unknown): NextResponse {
  if (e instanceof AppError) {
    return NextResponse.json({ error: { code: e.code, message: e.message } }, { status: e.status });
  }
  log.error({ err: e }, "unhandled API error");
  return NextResponse.json(
    { error: { code: "internal", message: "Something went wrong on our side." } },
    { status: 500 },
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Postgres raises on a malformed uuid, which would surface as a 500. */
export function assertUuid(value: string, what = "id"): string {
  if (!UUID.test(value)) throw notFound(`No such ${what}`);
  return value;
}
