import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Loads .env.test before any module reads process.env, so a clean clone can
 * run `npm test` without a setup step. Values already in the environment win,
 * which is what lets CI point DATABASE_URL somewhere else.
 */
const file = path.join(process.cwd(), ".env.test");
try {
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (process.env[key] === undefined) process.env[key] = trimmed.slice(eq + 1).trim();
  }
} catch {
  /* no .env.test is fine when the environment is already set */
}
