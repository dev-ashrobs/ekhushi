import { defineConfig, devices } from "@playwright/test";
import "./tests/setup-env";

/**
 * The server under test and the tests themselves must share RAZORPAY_WEBHOOK_SECRET,
 * or every signed webhook in the suite is rejected and it looks like an app bug.
 * Loading .env.test here and handing the same values to webServer is what keeps
 * them in step. Reuse of an already-running dev server is opt-in for that reason.
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);
const BASE = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: BASE,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH, args: ["--no-sandbox"] }
      : {},
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `${BASE}/api/health`,
    // Opt in with E2E_REUSE=1 only when the running server was started with
    // the same .env.test values.
    reuseExistingServer: process.env.E2E_REUSE === "1",
    timeout: 240_000,
    stdout: "pipe",
    stderr: "pipe",
    env: {
      DATABASE_URL: process.env.DATABASE_URL!,
      NEXT_PUBLIC_SITE_URL: BASE,
      PAYMENTS_MODE: "mock",
      // the suite exercises the real paid path, so mock settlement is enabled
      ALLOW_MOCK_SETTLE: "1",
      // the suite signs in without Google; refused in production without this
      ALLOW_DEV_LOGIN: "1",
      ADMIN_EMAILS: "boss@example.in,fresh-admin@example.in",
      // Deliberately NOT the admin address: the suite checks that staff get
      // the weaker permission and nothing more.
      STAFF_EMAILS: "staff@example.in",
      APP_SECRET: "e2e-app-secret-long-enough",
      // The suite shares one address, so the ordinary per-IP budgets would
      // starve later tests. Unlock is left at its real value: its bucket is
      // per gift, so flooding one gift cannot affect anything else.
      //
      // Draft creation is the exception and runs at its REAL limit, because
      // its tight bucket is keyed on the anonymous cookie and every test
      // gets a fresh browser context — so tests no longer share it, and the
      // limit customers actually meet is the one under test. Only the
      // per-IP backstop, which the whole suite does share, is loosened.
      RL_DRAFT_CREATE: process.env.RL_DRAFT_CREATE ?? "40",
      RL_DRAFT_CREATE_IP: "20000",
      RL_DRAFT_SAVE: "5000",
      RL_ORDER_CREATE: "2000",
      RL_PHOTO_UPLOAD: "2000",
      RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET!,
      LOG_LEVEL: process.env.LOG_LEVEL ?? "warn",
    },
  },
});
