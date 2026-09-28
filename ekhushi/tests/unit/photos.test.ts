import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { db, schema } from "@/db";
import { buildGiftArchive } from "@/lib/archive";
import { sanitiseJpeg } from "@/lib/jpeg";
import { photoIdFrom, photos, photoUrl } from "@/lib/photo-store";
import { TEMPLATES, TEMPLATE_KEYS } from "@/templates/registry";
import { buildConfig, renderGiftPage } from "@/templates/render";
import { eq } from "drizzle-orm";

const clean = sanitiseJpeg(readFileSync(path.join(process.cwd(), "tests/fixtures/gps-photo.jpg")));
const made: string[] = [];

async function store(anonId = "anon-test") {
  const p = await photos.put({ anonId, data: clean.bytes, width: clean.width, height: clean.height });
  made.push(p.id);
  return p;
}

afterAll(async () => {
  for (const id of made) {
    await db.delete(schema.giftPhotos).where(eq(schema.giftPhotos.id, id));
  }
});

describe("no photo means no change", () => {
  it.each(TEMPLATE_KEYS)("%s leaves its photo field empty", async (key) => {
    const cfg = await buildConfig(key, { to: "Mumma", from: "Ananya" });
    const field = TEMPLATES[key]!.photoKey!;
    expect(cfg[field]).toBe("");
  });

  it("the rendered page carries no image element when nothing was uploaded", async () => {
    const cfg = await buildConfig("mum_garden", { to: "Mumma" });
    const { html } = await renderGiftPage({ templateKey: "mum_garden", page: "index.html", slug: "abc", config: cfg });
    expect(html).not.toContain("/p/");
  });
});

describe("one photo, and only one", () => {
  it.each(TEMPLATE_KEYS)("%s takes a photo where its design puts one", async (key) => {
    const cfg = await buildConfig(key, { to: "Mumma" }, { photoSrc: "/p/abc" });
    expect(cfg[TEMPLATES[key]!.photoKey!]).toBe("/p/abc");
  });

  it("ignores a content blob that tries to smuggle in a list of photos", () => {
    expect(photoIdFrom({ photoId: ["a", "b"] as unknown as string })).toBeNull();
    expect(photoIdFrom({ photoId: "../../etc/passwd" })).toBeNull();
    expect(photoIdFrom({ photoId: "https://evil.example/x.jpg" })).toBeNull();
    expect(photoIdFrom({ photoId: "" })).toBeNull();
    expect(photoIdFrom({})).toBeNull();
    expect(photoIdFrom({ photoId: "0b5d2f4a-1c3e-4b8a-9f2d-7e6c5a4b3d21" })).toBe(
      "0b5d2f4a-1c3e-4b8a-9f2d-7e6c5a4b3d21",
    );
  });

  it("only ever puts one image on the page, however the config is nested", async () => {
    const cfg = await buildConfig("her_birthday_blush", { to: "Priya" }, { photoSrc: "/p/one" });
    const { html } = await renderGiftPage({
      templateKey: "her_birthday_blush",
      page: "index.html",
      slug: "abc",
      config: cfg,
    });
    expect(html.split("/p/one").length - 1).toBe(1);
  });
});

describe("what the store keeps and gives back", () => {
  it("returns the exact bytes it was given", async () => {
    const put = await store();
    const got = await photos.get(put.id);
    expect(got?.data).toEqual(clean.bytes);
    expect(got?.mime).toBe("image/jpeg");
    expect({ w: got?.width, h: got?.height }).toEqual({ w: 320, h: 240 });
  });

  it("what it stored has no location data left in it", async () => {
    const put = await store();
    const got = await photos.get(put.id);
    expect(got!.data.includes(Buffer.from("Exif"))).toBe(false);
    expect(got!.data.includes(Buffer.from("Phone X Pro Max"))).toBe(false);
  });

  it("is nothing to anyone with the wrong id", async () => {
    expect(await photos.get("11111111-2222-3333-4444-555555555555")).toBeNull();
  });

  it("lets the owner delete a photo that is still on a draft", async () => {
    const put = await store("anon-owner");
    expect(await photos.deleteUnattached({ photoId: put.id, anonId: "anon-owner" })).toBe(true);
    expect(await photos.get(put.id)).toBeNull();
  });

  it("refuses to delete someone else's photo", async () => {
    const put = await store("anon-owner");
    expect(await photos.deleteUnattached({ photoId: put.id, anonId: "anon-stranger" })).toBe(false);
    expect(await photos.get(put.id)).not.toBeNull();
  });

  it("refuses an edit-delete once the photo belongs to a published gift", async () => {
    const put = await store("anon-owner");
    const [gift] = await db
      .insert(schema.gifts)
      .values({
        slug: `photo-test-${Date.now()}`,
        anonId: "anon-owner",
        templateKey: "mum_garden",
        relationshipId: "parents",
        occasionId: "mum",
        content: { to: "Mumma", photoId: put.id },
        status: "live",
      })
      .returning();

    await photos.attachToGift({ photoId: put.id, giftId: gift!.id });
    expect(await photos.deleteUnattached({ photoId: put.id, anonId: "anon-owner" })).toBe(false);

    // Taking the gift down does remove it, which is the other door.
    expect(await photos.deleteForGift(gift!.id)).toBe(1);
    expect(await photos.get(put.id)).toBeNull();
    await db.delete(schema.gifts).where(eq(schema.gifts.id, gift!.id));
  });

  it("sweeps an upload that never became a gift, and spares a recent one", async () => {
    const old = await store("anon-abandoned");
    const fresh = await store("anon-busy");
    await db
      .update(schema.giftPhotos)
      .set({ createdAt: new Date(Date.now() - 100 * 86_400_000) })
      .where(eq(schema.giftPhotos.id, old.id));

    const cutoff = new Date(Date.now() - 90 * 86_400_000);
    await photos.deleteOrphansOlderThan(cutoff);

    expect(await photos.get(old.id)).toBeNull();
    expect(await photos.get(fresh.id)).not.toBeNull();
  });
});

describe("the downloadable copy", () => {
  it("packs the photograph beside the pages and points the HTML at it", async () => {
    const put = await store();
    const archive = await buildGiftArchive({
      slug: "abcd1234",
      templateKey: "mum_garden",
      content: { to: "Mumma", from: "Ananya", photoId: put.id },
    });

    expect(archive.files).toContain("photo.jpg");
    // Local filename, not our URL: the folder has to work with no internet.
    const html = archive.bytes.toString("latin1");
    expect(html).toContain('"coverPhoto":"photo.jpg"');
    expect(html).not.toContain(photoUrl(put.id));
    expect(html).toContain("The photograph is in this folder");
  });

  it("says nothing about a photograph when there isn't one", async () => {
    const archive = await buildGiftArchive({
      slug: "abcd1234",
      templateKey: "mum_garden",
      content: { to: "Mumma" },
    });
    expect(archive.files).not.toContain("photo.jpg");
    expect(archive.bytes.toString("latin1")).not.toContain("The photograph is in this folder");
  });
});
