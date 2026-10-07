import { z } from "zod";

/**
 * Validated once, at import. A missing DATABASE_URL should fail with a
 * sentence, not with `undefined is not a function` three layers down.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required — see .env.example"),
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3000"),
  PAYMENTS_MODE: z.enum(["mock", "live"]).default("mock"),
  ALLOW_MOCK_SETTLE: z.string().optional(),
  RAZORPAY_KEY_ID: z.string().default(""),
  RAZORPAY_KEY_SECRET: z.string().default(""),
  RAZORPAY_WEBHOOK_SECRET: z.string().default(""),
  LOG_LEVEL: z.enum(["trace", "debug", "info", "warn", "error"]).default("info"),
  /** Signs gift unlock cookies. Password locking is disabled without it. */
  APP_SECRET: z.string().default(""),

  /** Sign in with Google. Both empty = signing in is switched off. */
  GOOGLE_CLIENT_ID: z.string().default(""),
  GOOGLE_CLIENT_SECRET: z.string().default(""),
  /** Comma-separated. These accounts can see and correct invoice numbers. */
  ADMIN_EMAILS: z.string().default(""),
  /**
   * Comma-separated. Accounts that work on this site rather than buy from
   * it: they publish free without limit and can download a copy of their own
   * gifts. Deliberately weaker than ADMIN_EMAILS — no invoices, no other
   * people's orders, no admin pages. Leave empty and nobody is staff.
   */
  STAFF_EMAILS: z.string().default(""),
  /** Test-only sign-in. Refused in production unless deliberately enabled. */
  ALLOW_DEV_LOGIN: z.string().optional(),

  BIZ_ENTITY: z.string().default("[Registered entity name]"),
  BIZ_ADDRESS: z.string().default("[Full registered address, with PIN code]"),
  BIZ_EMAIL: z.string().default("[support@yourdomain.in]"),
  BIZ_PHONE: z.string().default("[+91 XXXXX XXXXX]"),
  BIZ_GSTIN: z.string().default("[GSTIN]"),
  BIZ_OFFICER: z.string().default("[Grievance Officer name]"),
  BIZ_OFFICER_EMAIL: z.string().default("[grievance@yourdomain.in]"),
  BIZ_CITY: z.string().default("[City]"),
  BIZ_STATE: z.string().default("[State]"),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const lines = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`);
  throw new Error(`Environment is not usable:\n${lines.join("\n")}\n\nCopy .env.example to .env.local.`);
}

export const env = parsed.data;

/** live mode needs all three keys; say so loudly rather than half-working. */
export function assertLivePaymentsConfigured(): void {
  if (env.PAYMENTS_MODE !== "live") return;
  const missing = (["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"] as const).filter(
    (k) => !env[k],
  );
  if (missing.length) {
    throw new Error(`PAYMENTS_MODE=live but these are empty: ${missing.join(", ")}`);
  }
}

/**
 * Can a visitor actually complete a purchase right now?
 *
 * In mock mode the settle endpoint hands out gifts for free, which is fine on
 * a laptop and unacceptable on a public domain. So mock payments only complete
 * outside production, or when ALLOW_MOCK_SETTLE=1 is set deliberately. A public
 * deployment waiting on Razorpay activation therefore shows "publishing opens
 * soon" instead of a pay button — honest, and it cannot be abused.
 */
export function mockSettleAllowed(): boolean {
  return env.PAYMENTS_MODE === "mock" && (env.NODE_ENV !== "production" || env.ALLOW_MOCK_SETTLE === "1");
}

/**
 * A sign-in shortcut that skips Google entirely, for the browser tests.
 *
 * Guarded exactly like mock settlement, and for the same reason: on a public
 * site it would be a button that logs anyone in as anyone. Outside production
 * it is on; in production it takes a deliberate environment variable, and
 * that variable has no business being set on the live site.
 */
export function devLoginAllowed(): boolean {
  return env.NODE_ENV !== "production" || env.ALLOW_DEV_LOGIN === "1";
}

export function paymentsReady(): boolean {
  if (env.PAYMENTS_MODE === "live") return true;
  return mockSettleAllowed();
}

export const businessDetails = {
  entity: env.BIZ_ENTITY,
  address: env.BIZ_ADDRESS,
  email: env.BIZ_EMAIL,
  phone: env.BIZ_PHONE,
  gstin: env.BIZ_GSTIN,
  officer: env.BIZ_OFFICER,
  officerEmail: env.BIZ_OFFICER_EMAIL,
  city: env.BIZ_CITY,
  state: env.BIZ_STATE,
};

/** Anything still in [brackets] is an unfilled placeholder. */
export function unfilledBusinessFields(): string[] {
  return Object.entries(businessDetails)
    .filter(([, v]) => /^\[.*\]$/.test(v))
    .map(([k]) => k);
}
