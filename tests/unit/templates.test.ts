import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FLOW, type TemplateKey } from "@/lib/flow";
import { PALETTES } from "@/lib/palettes";
import { TEMPLATES, TEMPLATE_KEYS } from "@/templates/registry";
import { buildConfig, renderGiftPage, safeJson, templateDefaults } from "@/templates/render";
import { findOccasion } from "@/lib/flow";

const ROOT = process.cwd();

const ALL_OCCASIONS = FLOW.flatMap((r) => r.occasions.map((o) => ({ rel: r.id, ...o })));

/**
 * The contract test. FLOW, the registry and the palettes are three lists that
 * have to agree, and nothing else notices when they drift apart.
 */
describe("FLOW, registry and palettes agree", () => {
  it("every occasion points at a template that exists", () => {
    for (const o of ALL_OCCASIONS) {
      expect(TEMPLATES[o.templateKey], `${o.rel}/${o.id} -> ${o.templateKey}`).toBeDefined();
      expect(PALETTES[o.templateKey], `palette for ${o.templateKey}`).toBeDefined();
    }
  });

  it("every template is reachable from some occasion", () => {
    const used = new Set(ALL_OCCASIONS.map((o) => o.templateKey));
    for (const key of TEMPLATE_KEYS) {
      expect(used.has(key), `${key} has no route into it`).toBe(true);
    }
  });

  it("each template reads a field the form actually collects", () => {
    for (const o of ALL_OCCASIONS) {
      const spec = TEMPLATES[o.templateKey]!;
      const ids = o.fields.map((f) => f.id);
      expect(ids, `${o.rel}/${o.id} must collect '${spec.listField}'`).toContain(spec.listField);
      expect(ids).toContain("from");

      /* Two kinds of design, and the form has to match which one it is.
         A letter to one named person must ask for the name. A broadcast —
         the Dussehra greeting, forwarded to a family group — must NOT:
         collecting a recipient the page never prints is asking somebody for
         a name and then doing nothing with it. */
      if (spec.toName) {
        expect(ids, `${o.rel}/${o.id} is addressed, so it must ask who to`).toContain("to");
      } else {
        expect(ids, `${o.rel}/${o.id} has no recipient, so it must not ask for one`).not.toContain("to");
      }
    }
  });

  it("a design with no recipient says what the link should be called", () => {
    /* Without this the share title falls back to the catalogue label, and a
       family group gets a link announcing itself as "Dussehra greetings". */
    for (const o of ALL_OCCASIONS) {
      if (TEMPLATES[o.templateKey]!.toName) continue;
      expect(o.shareTitle, `${o.rel}/${o.id} needs a shareTitle`).toBeTruthy();
    }
  });
});

describe("every template renders a real page", () => {
  it.each(TEMPLATE_KEYS)("%s", async (key: TemplateKey) => {
    const spec = TEMPLATES[key]!;

    const defaults = await templateDefaults(spec);
    expect(Object.keys(defaults).length).toBeGreaterThan(2);

    const config = await buildConfig(key, {
      to: "Meera",
      from: "Arjun",
      [spec.listField]: "First line here.\nSecond line here.\nThird line here.",
    });

    if (spec.toName) {
      expect(config[spec.toName]).toBe("Meera");
    } else {
      /* A design with no recipient must not quietly park the name somewhere.
         Dussehra is a broadcast — there is no "Dear ___" in it — so a `to`
         arriving in the content is dropped, not written into some other
         field where it would surface in the copy. */
      expect(Object.values(config)).not.toContain("Meera");
    }
    expect(config[spec.fromName]).toBe("Arjun");

    const { html, scriptHashes } = await renderGiftPage({
      templateKey: key,
      page: spec.pages[0]!,
      slug: "TESTSLUG",
      config,
    });

    // a strict script-src needs one hash per injected script, and no more
    expect(scriptHashes).toHaveLength(2);
    for (const h of scriptHashes) expect(h).toMatch(/^'sha256-[A-Za-z0-9+/]+=*'$/);

    // the gift's own config replaced the demo one, and nothing still loads it
    expect(html).toContain(`window.${spec.configGlobal} =`);
    expect(html).not.toMatch(/src="config\.js"/);
    /* The buyer's own words reached the page. For a letter that is the
       recipient's name; for a broadcast there is none, so the sender's name
       is the thing that must have survived the round trip. */
    expect(html).toContain(spec.toName ? "Meera" : "Arjun");

    // assets point at the shared, cacheable copy
    expect(html).toContain(`/t/${spec.dir}/styles.css`);
    expect(html).not.toMatch(/<script src="(?!\/t\/|https?:)/);

    // the privacy policy promises gift links are not listed by search engines
    expect(html).toContain('name="robots" content="noindex,nofollow"');
  });

  it("keeps the person's own lines and the template's flourishes", async () => {
    const spec = TEMPLATES.dad_comic;
    const config = await buildConfig("dad_comic", {
      to: "Papa",
      from: "Ananya",
      powers: "He fixes anything by staring at it.\nNever once late.",
    });
    const items = (config.powers as { items: Record<string, unknown>[] }).items;
    expect(items).toHaveLength(2);
    expect(items[0]![spec.textKey]).toBe("He fixes anything by staring at it.");
    // icon and name come from the template so a two-line gift still looks designed
    expect(items[0]!.icon).toBeTruthy();
    expect(items[0]!.name).toBeTruthy();
  });

  it("falls back to the template's own content when nothing was written", async () => {
    const config = await buildConfig("mum_garden", { to: "Mumma", from: "Riya" });
    const items = (config.things as { items: unknown[] }).items;
    expect(items.length).toBeGreaterThan(0);
  });

  it("serves multi-page templates and rewrites the links between them", async () => {
    const spec = TEMPLATES.her_birthday_blush;
    expect(spec.pages.length).toBeGreaterThan(1);
    const config = await buildConfig("her_birthday_blush", { to: "Priya", from: "Kabir" });
    const { html } = await renderGiftPage({
      templateKey: "her_birthday_blush",
      page: "index.html",
      slug: "SLUG123",
      config,
    });
    expect(html).toContain('href="/g/SLUG123/timeline.html"');
    // anchors are untouched — nine of the ten templates navigate only by anchor
    expect(html).not.toContain('href="/g/SLUG123/#');
  });

  it("rejects a page that is not part of the template", async () => {
    const config = await buildConfig("mum_garden", { to: "A", from: "B" });
    await expect(
      renderGiftPage({ templateKey: "mum_garden", page: "../../etc/passwd", slug: "S", config }),
    ).rejects.toThrow();
  });
});

describe("config is embedded safely", () => {
  it("cannot close the script tag it lives in", () => {
    const out = safeJson({ note: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("</script>");
    expect(out).toContain("\\u003c");
  });

  it("survives a gift full of angle brackets", async () => {
    const config = await buildConfig("surprise_dabba", {
      to: "<img src=x onerror=alert(1)>",
      from: "B",
      notes: "</script>",
    });
    const { html } = await renderGiftPage({ templateKey: "surprise_dabba", page: "index.html", slug: "S", config });
    const scripts = html.match(/<script>[\s\S]*?<\/script>/g) ?? [];
    expect(scripts.length).toBeGreaterThan(0);
    expect(html).not.toContain("onerror=alert(1)>");
  });
});

describe("the client-safe policy nav stays in step with the server docs", () => {
  it("lists exactly the pages that exist", async () => {
    const { assertNavMatchesDocs } = await import("@/lib/legal");
    const { LEGAL_NAV } = await import("@/lib/legal-nav");
    expect(() => assertNavMatchesDocs(LEGAL_NAV)).not.toThrow();
  });
});

describe("the downloadable copy", () => {
  it("is a valid zip that opens without a server", async () => {
    const { buildGiftArchive } = await import("@/lib/archive");
    const { filename, bytes, files } = await buildGiftArchive({
      slug: "ARCHIVESLUG123456789",
      templateKey: "her_birthday_blush",
      content: { to: "Meera", from: "Arjun", memories: "The day we met.\nThe ordinary Tuesday." },
    });

    expect(filename).toMatch(/^ekhushi-Meera-[0-9A-Za-z]{8}\.zip$/);
    // real zip magic, and an end-of-central-directory record
    expect(bytes.subarray(0, 4).toString("hex")).toBe("504b0304");
    expect(bytes.includes(Buffer.from("504b0506", "hex"))).toBe(true);

    // every page of a four-page template, plus its stylesheet and the note
    for (const name of ["index.html", "timeline.html", "wish.html", "gift.html", "styles.css", "READ ME FIRST.txt"]) {
      expect(files, name).toContain(name);
    }
    // the demo config must not be shipped — this gift's own is already inline
    expect(files).not.toContain("config.js");
    // and the person's own words are really in there
    expect(bytes.toString("utf8")).toContain("The ordinary Tuesday.");
  });

  it("points at neighbouring files, not at the website", async () => {
    const { buildConfig, renderGiftPage } = await import("@/templates/render");
    const config = await buildConfig("her_birthday_blush", { to: "A", from: "B" });
    const { html } = await renderGiftPage({
      templateKey: "her_birthday_blush",
      page: "index.html",
      slug: "S",
      config,
      assetBase: "",
      linkBase: "",
    });
    expect(html).toContain('href="styles.css"');
    expect(html).not.toContain("/t/her-birthday-blush/");
    expect(html).toContain('href="timeline.html"');
    expect(html).not.toContain("/g/S/");
  });
});

describe("a friend's gift borrows the design, not the romance", () => {
  it("replaces the lines that assume a partner", async () => {
    const partner = await buildConfig("his_birthday_candlelit", { to: "Rohan", from: "Arjun" });
    const friend = await buildConfig(
      "his_birthday_candlelit",
      { to: "Rohan", from: "Arjun" },
      { overrides: findOccasion("friends", "him")!.configOverrides },
    );

    // The partner version signs off the way a partner would. The friend one
    // must not, or somebody sends their mate a site calling him "my love".
    const pGift = partner.gift as Record<string, string>;
    const fGift = friend.gift as Record<string, string>;
    expect(pGift.signature).toMatch(/my love/i);
    expect(fGift.signature).not.toMatch(/my love/i);
    expect(fGift.signature).toContain("yaar");
    expect(fGift.letter).not.toMatch(/my love|in love/i);
  });

  it("leaves everything the override does not name exactly as the design wrote it", async () => {
    const partner = await buildConfig("his_birthday_candlelit", { to: "R" });
    const friend = await buildConfig(
      "his_birthday_candlelit",
      { to: "R" },
      { overrides: findOccasion("friends", "him")!.configOverrides },
    );
    expect(friend.cake).toBeDefined();
    expect((friend.cover as Record<string, string>).title).toBe(
      (partner.cover as Record<string, string>).title,
    );
  });

  it("still lets the buyer's own words win over both", async () => {
    const cfg = await buildConfig(
      "his_birthday_candlelit",
      { to: "Rohan", from: "Arjun", reasons: "You show up, every time." },
      { overrides: findOccasion("friends", "him")!.configOverrides },
    );
    const items = (cfg.reasons as { items: { text: string }[] }).items;
    expect(items).toHaveLength(1);
    expect(items[0]!.text).toBe("You show up, every time.");
  });

  it("changes nothing for a gift whose occasion names no overrides", async () => {
    const plain = await buildConfig("mum_garden", { to: "Mumma" });
    const same = await buildConfig("mum_garden", { to: "Mumma" }, { overrides: undefined });
    expect(same).toEqual(plain);
  });
});

describe("what the server appends to a gift page must not break its layout", () => {
  /* Two things are appended to <body> when a gift is served: the "Report
     this page" line, and the voice control when the gift has one. If a
     design's body is a flex or grid container, each of those becomes a
     COLUMN beside the content instead of a block under it — the card is
     squeezed and the report link ends up in a band up the side.

     That shipped once, on the four-page design, and the only visible
     symptom was "the page looks a bit cramped". Checked here across every
     design, cheaply, rather than waiting to notice it again. */
  const sheets = fs
    .readdirSync(path.join(ROOT, "templates"))
    .filter((d) => fs.statSync(path.join(ROOT, "templates", d)).isDirectory())
    .map((d) => ({ dir: d, css: fs.readFileSync(path.join(ROOT, "templates", d, "styles.css"), "utf8") }));

  it("covers every design", () => {
    expect(sheets.length).toBe(TEMPLATE_KEYS.length);
  });

  it.each(sheets.map((s) => s.dir))("%s does not lay its body out as flex or grid", (dir) => {
    const css = sheets.find((s) => s.dir === dir)!.css;
    /* Every top-level `body { … }` block — not `body.something`, which is a
       state class and cannot be the page's base layout. */
    for (const m of css.matchAll(/(^|\})\s*body\s*\{([^}]*)\}/g)) {
      const decls = m[2]!.replace(/\/\*[\s\S]*?\*\//g, "");
      const display = /display\s*:\s*([a-z-]+)/i.exec(decls)?.[1]?.toLowerCase();
      expect(display === "flex" || display === "grid", `${dir}: body is display:${display}`).toBe(false);
    }
  });
});
