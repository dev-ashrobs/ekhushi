import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { templateSpec } from "@/templates/registry";
import { findOccasion } from "@/lib/flow";
import { buildConfig, renderGiftPage } from "@/templates/render";
import { giftTitle } from "./gift-title";
import { photoIdFrom, photos } from "./photo-store";
import { makeZip, type ZipEntry } from "./zip";

const ROOT = path.join(process.cwd(), "templates");

/**
 * Builds a self-contained copy of one gift: open `index.html` from a hard
 * disk, with no internet and no server, and it works.
 *
 * This is what makes a long promise honest. Hosting something "permanently"
 * is a commitment no small company can actually make — a domain lapses, a
 * provider closes, a business stops. A copy the customer holds does not
 * depend on any of that, so the promise becomes "yours to keep" rather than
 * "ours to host forever", and that one is keepable.
 */
export async function buildGiftArchive(gift: {
  slug: string;
  templateKey: string;
  content: Record<string, unknown>;
  /* Optional because the archive predates occasions carrying their own copy.
     Without them the design's own words are used, which is what every gift
     made before the friend versions existed should get. */
  relationshipId?: string;
  occasionId?: string;
}): Promise<{ filename: string; bytes: Buffer; files: string[] }> {
  const spec = templateSpec(gift.templateKey);
  if (!spec) throw new Error(`Unknown template: ${gift.templateKey}`);

  // The photograph travels with the copy. A downloadable gift that opens with
  // a hole where the picture was is not the thing that was bought, and it is
  // the one file here that cannot be regenerated from the template folder.
  const photoId = photoIdFrom(gift.content);
  const photo = photoId ? await photos.get(photoId) : null;
  const PHOTO_FILE = "photo.jpg";

  const config = await buildConfig(gift.templateKey, gift.content, {
    overrides: findOccasion(gift.relationshipId ?? "", gift.occasionId ?? "")?.configOverrides,
    photoSrc: photo ? PHOTO_FILE : null,
  });
  /* A greeting with no recipient is titled by what it is and who sent it,
     the same way the hosted page is. The old fallback here was the literal
     word "someone", which on a Dussehra gift produced a README beginning
     "A copy of the gift made for someone." */
  const title = giftTitle(gift.templateKey, gift.relationshipId ?? null, gift.occasionId ?? null, gift.content);
  const to = typeof gift.content.to === "string" ? gift.content.to.trim() : "";
  const entries: ZipEntry[] = [];
  if (photo) entries.push({ name: PHOTO_FILE, data: photo.data });

  // Every page, with assets and links pointing at neighbouring files.
  for (const page of spec.pages) {
    const { html } = await renderGiftPage({
      templateKey: gift.templateKey,
      page,
      slug: gift.slug,
      config,
      title,
      assetBase: "",
      linkBase: "",
    });
    entries.push({ name: page, data: html });
  }

  // The template's own stylesheet and scripts, beside them. config.js is left
  // out on purpose — this gift's configuration is already inline in the HTML.
  for (const file of await readdir(path.join(ROOT, spec.dir))) {
    if (file.endsWith(".html") || file === "config.js" || file === "README.md") continue;
    entries.push({ name: file, data: await readFile(path.join(ROOT, spec.dir, file)) });
  }

  entries.push({
    name: "READ ME FIRST.txt",
    data:
      (to ? `A copy of the gift made for ${to}.\r\n\r\n` : `A copy of your ${title}.\r\n\r\n`) +
      `Open index.html in any web browser. It needs no internet connection and\r\n` +
      `no account — it will keep working on this computer for as long as the\r\n` +
      `files exist, whatever happens to the website it came from.\r\n\r\n` +
      `Keep the whole folder together. Moving index.html on its own will lose\r\n` +
      `the styling.\r\n\r\n` +
      (photo
        ? `The photograph is in this folder as ${PHOTO_FILE}. It is yours — it\r\n` +
          `opens with the gift offline, and it is also a normal image file you\r\n` +
          `can keep or print on its own.\r\n\r\n`
        : "") +
      `One small difference from the online version: the lettering falls back to\r\n` +
      `your computer's fonts.\r\n\r\n` +
      `Made with e खुशी.\r\n`,
  });

  const safe = (to || title).replace(/[^\p{L}\p{N} _-]/gu, "").trim().replace(/\s+/g, "-") || "gift";
  return {
    filename: `ekhushi-${safe}-${gift.slug.slice(0, 8)}.zip`,
    bytes: makeZip(entries),
    files: entries.map((e) => e.name),
  };
}
