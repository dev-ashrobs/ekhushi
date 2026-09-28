/**
 * templates/ is the single source of truth for the ten microsites.
 * Their CSS and JS have to be served statically, so they are copied into
 * public/t/<dir>/ before dev and before build. HTML and config.js are left
 * behind on purpose: the HTML is composed per gift, and config.js holds the
 * demo content that each gift replaces.
 */
import { cp, mkdir, readdir, rm, stat } from "node:fs/promises";
import path from "node:path";

const SRC = path.join(process.cwd(), "templates");
const OUT = path.join(process.cwd(), "public", "t");
const SKIP = new Set(["config.js", "README.md"]);

async function main() {
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });

  const dirs = (await readdir(SRC, { withFileTypes: true })).filter((d) => d.isDirectory());
  let copied = 0;

  for (const d of dirs) {
    const from = path.join(SRC, d.name);
    const to = path.join(OUT, d.name);
    await mkdir(to, { recursive: true });
    for (const f of await readdir(from)) {
      if (SKIP.has(f) || f.endsWith(".html")) continue;
      const s = await stat(path.join(from, f));
      if (s.isDirectory()) await cp(path.join(from, f), path.join(to, f), { recursive: true });
      else await cp(path.join(from, f), path.join(to, f));
      copied++;
    }
  }
  process.stdout.write(`sync-templates: ${dirs.length} templates, ${copied} assets -> public/t\n`);
}

main().catch((e) => {
  process.stderr.write(`sync-templates failed: ${e}\n`);
  process.exit(1);
});
