import pino from "pino";
import { env } from "./env";

/**
 * One logger. In dev it is human-readable; in production it is JSON so a log
 * platform can filter on giftId / orderId / event instead of grepping text.
 */
export const log = pino({
  level: env.LOG_LEVEL,
  base: { service: "ekhushi" },
  redact: {
    paths: ["req.headers.cookie", "req.headers.authorization", "*.razorpay_signature", "*.signature"],
    censor: "[redacted]",
  },
  ...(env.NODE_ENV === "development"
    ? { transport: { target: "pino-pretty", options: { colorize: true, translateTime: "HH:MM:ss" } } }
    : {}),
});

/** Wraps a request so every log line in it carries the same id. */
export function requestLogger(route: string) {
  return log.child({ route, rid: crypto.randomUUID().slice(0, 8) });
}
