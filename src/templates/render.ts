import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";
import { env } from "@/lib/env";
import { lines } from "@/lib/flow";
import { focusToCss } from "@/lib/photo-frame";
import { voiceLang } from "@/lib/voice";
import { templateSpec, type TemplateSpec } from "./registry";

const ROOT = path.join(process.cwd(), "templates");

/** Defaults are read once per template per process; they never change at runtime. */
const defaultsCache = new Map<string, Record<string, unknown>>();

/**
 * Each template ships a config.js written for a human to edit. Evaluating it in
 * a sandbox gives us its defaults for free, which is what lets a half-filled
 * gift still look designed instead of blank.
 */
export async function templateDefaults(spec: TemplateSpec): Promise<Record<string, unknown>> {
  const hit = defaultsCache.get(spec.dir);
  if (hit) return structuredClone(hit);

  const src = await readFile(path.join(ROOT, spec.dir, "config.js"), "utf8");
  const sandbox: { window: Record<string, unknown> } = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { timeout: 2000, filename: `${spec.dir}/config.js` });

  const cfg = sandbox.window[spec.configGlobal];
  if (!cfg || typeof cfg !== "object") {
    throw new Error(`${spec.dir}/config.js did not set window.${spec.configGlobal}`);
  }
  const obj = cfg as Record<string, unknown>;
  defaultsCache.set(spec.dir, obj);
  return structuredClone(obj);
}

function setPath(obj: Record<string, unknown>, dotted: string, value: unknown): void {
  const parts = dotted.split(".");
  let cur: Record<string, unknown> = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i]!;
    if (typeof cur[k] !== "object" || cur[k] === null) cur[k] = {};
    cur = cur[k] as Record<string, unknown>;
  }
  cur[parts[parts.length - 1]!] = value;
}

function getPath(obj: Record<string, unknown>, dotted: string): unknown {
  return dotted.split(".").reduce<unknown>((acc, k) => {
    if (acc && typeof acc === "object") return (acc as Record<string, unknown>)[k];
    return undefined;
  }, obj);
}

/**
 * Builds the config a template's scripts will read: its own defaults, with the
 * names and the person's own lines laid over the top.
 */
export async function buildConfig(
  templateKey: string,
  content: Record<string, unknown>,
  opts: {
    /**
     * Where this gift's one photograph is served from — `/p/<id>` online, or
     * a neighbouring filename in the downloadable copy. Left out and the
     * design renders exactly as it does with no photo, which is the whole
     * point of the field being optional.
     */
    photoSrc?: string | null;
    /**
     * Lines this occasion replaces in the template's own copy, by dotted
     * path. Applied before anything the buyer wrote, so their words still
     * win — these only move the design's own defaults.
     */
    overrides?: Record<string, unknown>;
  } = {},
): Promise<Record<string, unknown>> {
  const spec = templateSpec(templateKey);
  if (!spec) throw new Error(`Unknown template: ${templateKey}`);

  const cfg = await templateDefaults(spec);

  /* Two occasions can share a design and not share its words: the friend
     versions reuse the partner templates, which say things like "my love".
     Applied here, between the design's defaults and the buyer's own lines,
     so neither is lost. */
  if (opts.overrides) {
    for (const [dotted, value] of Object.entries(opts.overrides)) setPath(cfg, dotted, value);
  }

  if (spec.photoKey && opts.photoSrc) {
    cfg[spec.photoKey] = opts.photoSrc;
    /* Where inside the frame the photograph sits, chosen in the builder and
       carried here as two numbers rather than a cropped copy — the original
       file is never altered, so the choice stays reversible. Only set when
       there is a photo: with no photo there is no frame to position. */
    cfg[`${spec.photoKey}Focus`] = focusToCss(content.photoFocus);
  }


  /* Spoken guidance, where the design ships lines for it. Gated on the
     template's own defaults rather than a second list to keep in step: a
     template with no `voice` block gets no `voiceLang`, and adding one to a
     config.js is all it takes for this to start working there. */
  if (cfg.voice && typeof cfg.voice === "object") {
    cfg.voiceLang = voiceLang(content.voice);
  }

  const to = typeof content.to === "string" ? content.to.trim() : "";
  const from = typeof content.from === "string" ? content.from.trim() : "";
  /* A design with no `toName` is not addressed to anybody — the Dussehra
     greeting goes to a group the way a forwarded message does. A recipient
     name arriving for one of those is dropped rather than written into some
     other field: there is nowhere in the design for it to appear. */
  if (to && spec.toName) cfg[spec.toName] = to;
  if (from) cfg[spec.fromName] = from;

  const written = lines(content[spec.listField]);
  if (written.length) {
    const defaults = getPath(cfg, spec.listKey);
    const base = Array.isArray(defaults) && defaults.length ? defaults : [{}];
    const items = written.map((line, i) => {
      const seed = base[i % base.length];
      const item = seed && typeof seed === "object" ? structuredClone(seed) : {};
      (item as Record<string, unknown>)[spec.textKey] = line;
      return item;
    });
    setPath(cfg, spec.listKey, items);
  }

  if (spec.extra) Object.assign(cfg, spec.extra(content));
  return cfg;
}

/** Keeps a JSON literal from breaking out of the <script> that carries it. */
export function safeJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

const CONFIG_SCRIPT = /<script\s+src=["']config\.js["']\s*>\s*<\/script>/i;
const ASSET_SRC = /(<script\s+src=)["'](?!https?:|\/)([^"']+)["']/gi;
const ASSET_HREF = /(<link\b[^>]*?href=)["'](?!https?:|\/)([^"']+)["']/gi;
/**
 * Images a template ships with — today the e खुशी mark in the footer, and
 * whatever an eleventh template brings. `data:` is left alone because an
 * inlined image has nothing to rewrite, and so is anything already absolute.
 */
const ASSET_IMG = /(<img\b[^>]*?\ssrc=)["'](?!https?:|data:|\/)([^"']+)["']/gi;

/**
 * The placeholder every template's footer link carries.
 *
 * A template folder has to work opened straight from a disk, so it cannot
 * contain a variable — but it must not ship a live link to a domain we do
 * not own either. This is a reserved name (RFC 2606) that can never resolve,
 * and it is replaced with the real site on the way out.
 */
const BRAND_PLACEHOLDER = /https:\/\/ekhushi\.example\/?/g;

/**
 * Turns a template page into the page one gift is served as:
 *   - assets point at /t/<dir>/… so the CDN serves them, immutable and shared
 *   - config.js is replaced by this gift's own config, inline
 *   - the page is marked noindex, because the privacy policy promises that
 *
 * Page links are rewritten to /g/<slug>/<page>. They are NOT left relative and
 * a <base> tag is not used: nine of the ten templates navigate purely with
 * href="#anchor", and a <base> makes every one of those jump to a different
 * document. The trailing shim catches the links common.js builds at runtime.
 */
export type RenderedPage = {
  html: string;
  /** CSP hashes for the two scripts injected below, in `'sha256-…'` form. */
  scriptHashes: string[];
};

function sha256Csp(source: string): string {
  return `'sha256-${createHash("sha256").update(source, "utf8").digest("base64")}'`;
}

export async function renderGiftPage(args: {
  templateKey: string;
  page: string;
  slug: string;
  config: Record<string, unknown>;
  title?: string;
  reportHref?: string;
  /**
   * Where the template's CSS and JS are served from. Defaults to the shared,
   * cacheable copy. The downloadable archive passes "" so the same renderer
   * produces a folder that opens from a hard disk with no server at all.
   */
  assetBase?: string;
  /** Prefix for links between a template's pages. "" keeps them as filenames. */
  linkBase?: string;
  /** Where the footer mark links to. Defaults to this deployment's own address. */
  brandUrl?: string;
}): Promise<RenderedPage> {
  const spec = templateSpec(args.templateKey);
  if (!spec) throw new Error(`Unknown template: ${args.templateKey}`);
  if (!spec.pages.includes(args.page)) throw new Error(`Unknown page ${args.page} for ${args.templateKey}`);

  let html = await readFile(path.join(ROOT, spec.dir, args.page), "utf8");
  const base = args.assetBase ?? `/t/${spec.dir}/`;

  const configSource = `window.${spec.configGlobal} = ${safeJson(args.config)};`;
  if (!CONFIG_SCRIPT.test(html)) {
    throw new Error(`${spec.dir}/${args.page} has no <script src="config.js"> to replace`);
  }
  html = html.replace(CONFIG_SCRIPT, `<script>${configSource}</script>`);

  html = html.replace(ASSET_SRC, (_m, pre: string, file: string) => `${pre}"${base}${file}"`);
  html = html.replace(ASSET_HREF, (_m, pre: string, file: string) => `${pre}"${base}${file}"`);
  html = html.replace(ASSET_IMG, (_m, pre: string, file: string) => `${pre}"${base}${file}"`);

  html = html.replace(BRAND_PLACEHOLDER, escapeHtml(brandHome(args.brandUrl)));

  html = html.replace(/<head>/i, `<head>\n<meta name="robots" content="noindex,nofollow">`);

  const giftBase = args.linkBase ?? `/g/${args.slug}/`;
  html = html.replace(PAGE_LINK, (_m, pre: string, file: string) => `${pre}"${giftBase}${file}"`);

  const shimSource = shimScript(giftBase);
  html = html.replace(/<\/body>/i, `${reportLink(args.reportHref)}<script>${shimSource}</script>\n</body>`);

  if (args.title) {
    html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(args.title)}</title>`);
  }

  return { html, scriptHashes: [sha256Csp(configSource), sha256Csp(shimSource)] };
}

/**
 * The address the footer mark points at.
 *
 * Read from the deployment rather than written into ten template folders, so
 * moving domain is an environment variable and not a search-and-replace
 * across every microsite — including the copies already downloaded.
 */
function brandHome(override?: string): string {
  const url = (override ?? env.NEXT_PUBLIC_SITE_URL ?? "").trim();
  return url ? url.replace(/\/+$/, "") + "/" : "https://ekhushi.example/";
}

/**
 * A quiet way to report a gift that should not be online.
 *
 * We host words other people wrote, and the Terms promise to remove unlawful
 * content — a promise nobody can invoke if the only route to us is finding the
 * home page. Kept as small and far down as it can be while still existing.
 */
function reportLink(href?: string): string {
  if (!href) return "";
  return (
    `<div style="text-align:center;padding:26px 16px 18px;font:400 11px/1.5 system-ui,sans-serif;opacity:.45">` +
    `<a href="${escapeHtml(href)}" rel="nofollow noopener" style="color:inherit">Report this page</a></div>`
  );
}

const PAGE_LINK = /(<a\b[^>]*?href=)["'](?!https?:|\/|#)([\w.-]+\.html)["']/gi;

/**
 * common.js builds its nav links after load, so a static rewrite cannot reach
 * them. This runs last and re-points anything still pointing at a bare
 * <page>.html. Anchors are left alone, which is the whole reason for doing it
 * this way instead of with <base>.
 */
function shimScript(base: string): string {
  return `(function(){var b=${JSON.stringify(base)};function fix(){var as=document.querySelectorAll("a[href]");for(var i=0;i<as.length;i++){var h=as[i].getAttribute("href");if(h&&/^[\\w.-]+\\.html(\\?|#|$)/.test(h))as[i].setAttribute("href",b+h);}}if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",fix);}else{fix();}window.addEventListener("load",fix);})();`;
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
