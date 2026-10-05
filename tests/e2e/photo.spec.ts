import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { signIn } from "./_signin";

/* A new account for every test: the free-gift allowance is per account,
   so a shared one would make these depend on their own order. */
test.beforeEach(async ({ request }) => {
  await signIn(request);
});

const GPS_PHOTO = path.join(process.cwd(), "tests/fixtures/gps-photo.jpg");

async function draft(request: APIRequestContext, content: Record<string, string>) {
  const res = await request.post("/api/drafts", {
    data: { relationshipId: "parents", occasionId: "mum", content },
  });
  expect(res.status()).toBe(201);
  return (await res.json()).id as string;
}

test("a photo with GPS in it is stored with the GPS gone", async ({ request }) => {
  const original = readFileSync(GPS_PHOTO);
  expect(original.includes(Buffer.from("Exif"))).toBe(true);

  const up = await request.post("/api/photos", {
    headers: { "content-type": "image/jpeg" },
    data: original,
  });
  expect(up.status()).toBe(201);
  const { id, width, height } = await up.json();
  expect({ width, height }).toEqual({ width: 320, height: 240 });

  const served = await request.get(`/p/${id}`);
  expect(served.status()).toBe(200);
  expect(served.headers()["content-type"]).toBe("image/jpeg");
  expect(served.headers()["cache-control"]).toContain("immutable");
  expect(served.headers()["x-content-type-options"]).toBe("nosniff");

  const stored = await served.body();
  expect(stored.includes(Buffer.from("Exif"))).toBe(false);
  expect(stored.includes(Buffer.from("Phone X Pro Max"))).toBe(false);
  expect(stored.includes(Buffer.from("APPENDED-PAYLOAD"))).toBe(false);
  // Still a real, complete JPEG.
  expect(stored.subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]));
  expect(stored.subarray(-2)).toEqual(Buffer.from([0xff, 0xd9]));
});

test("an upload that is not a JPEG is refused", async ({ request }) => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(400)]);
  const res = await request.post("/api/photos", { headers: { "content-type": "image/jpeg" }, data: png });
  expect(res.status()).toBe(400);
  expect((await res.json()).error.message).toContain("not a JPEG");
});

test("a published gift shows its one photo", async ({ request }) => {
  const up = await request.post("/api/photos", {
    headers: { "content-type": "image/jpeg" },
    data: readFileSync(GPS_PHOTO),
  });
  const { id: photoId } = await up.json();

  const draftId = await draft(request, {
    to: "Mumma",
    from: "Ananya",
    things: "She knows before I say a word.",
    photoId,
  });

  const order = await (await request.post("/api/orders", { data: { draftId } })).json();
  await request.post("/api/dev/settle", { data: { orderId: order.orderId } });
  const slug = (await (await request.get(`/api/orders/${order.orderId}`)).json()).slug as string;

  const page = await request.get(`/g/${slug}`);
  expect(page.status()).toBe(200);
  const html = await page.text();
  expect(html).toContain(`/p/${photoId}`);
  // Exactly one. A gift carries one photograph, whatever the request said.
  expect(html.split(`/p/${photoId}`).length - 1).toBe(1);

  // The offline copy is no longer sold, so it is not reachable here. That the
  // archive still packs the photograph is proved in tests/unit/photos.test.ts,
  // against the builder directly.
  expect((await request.get(`/api/gift/${slug}/archive`)).status()).toBe(403);
});

test("a gift with no photo is served exactly as it always was", async ({ request }) => {
  const draftId = await draft(request, { to: "Mumma", from: "Ananya", things: "One line." });
  const order = await (await request.post("/api/orders", { data: { draftId } })).json();
  await request.post("/api/dev/settle", { data: { orderId: order.orderId } });
  const slug = (await (await request.get(`/api/orders/${order.orderId}`)).json()).slug as string;

  const html = await (await request.get(`/g/${slug}`)).text();
  expect(html).toContain("Mumma");
  expect(html).toContain('"coverPhoto":""');
  expect(html).not.toContain("/p/");
});

test("a pasted photo id belonging to someone else does not end up in your gift", async ({ request, playwright }) => {
  // Someone else's upload, made in a separate browser context so it carries a
  // different anonymous id.
  const stranger = await playwright.request.newContext({ baseURL: test.info().project.use.baseURL });
  const theirs = await stranger.post("/api/photos", {
    headers: { "content-type": "image/jpeg" },
    data: readFileSync(GPS_PHOTO),
  });
  const { id: theirPhotoId } = await theirs.json();
  await stranger.dispose();

  const draftId = await draft(request, { to: "Mumma", things: "One line.", photoId: theirPhotoId });
  const order = await (await request.post("/api/orders", { data: { draftId } })).json();
  await request.post("/api/dev/settle", { data: { orderId: order.orderId } });
  const slug = (await (await request.get(`/api/orders/${order.orderId}`)).json()).slug as string;

  const html = await (await request.get(`/g/${slug}`)).text();
  expect(html).toContain("Mumma");
  expect(html).not.toContain(`/p/${theirPhotoId}`);
});

test("the builder uploads one photo, shows it, and lets you take it off again", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Parents/ }).click();
  await page.getByRole("button", { name: /Mumma's birthday/ }).click();
  await page.locator("#f_to").fill("Mumma");
  await page.getByRole("button", { name: /Aage chalo/ }).click();

  await expect(page.getByText("Add one photo")).toBeVisible();
  await page.locator("#f_photo").setInputFiles(GPS_PHOTO);

  const preview = page.locator(".photo-picked img");
  await expect(preview).toBeVisible({ timeout: 15_000 });
  await expect(preview).toHaveAttribute("alt", /Mumma/);
  // The upload really happened: the field holds a stored id, not just a blob.
  await expect
    .poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem("ekhushi-draft") ?? "{}")?.data?.photoId))
    .toMatch(/^[0-9a-f-]{36}$/);

  const id = await page.evaluate(
    () => JSON.parse(localStorage.getItem("ekhushi-draft") ?? "{}")?.data?.photoId as string,
  );
  expect((await page.request.get(`/p/${id}`)).status()).toBe(200);

  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Add one photo")).toBeVisible();
  // Removed means the bytes are gone, not just unlinked.
  await expect.poll(async () => (await page.request.get(`/p/${id}`)).status()).toBe(404);
});

test("one photograph, on the opening screen, and nowhere else", async ({ request, page }) => {
  const up = await request.post("/api/photos", {
    headers: { "content-type": "image/jpeg" },
    data: readFileSync(GPS_PHOTO),
  });
  const { id: photoId } = await up.json();

  const draftId = await draft(request, {
    to: "Mumma",
    from: "Ananya",
    things: "She knows before I say a word.",
    photoId,
  });
  const order = await (await request.post("/api/orders", { data: { draftId } })).json();
  await request.post("/api/dev/settle", { data: { orderId: order.orderId } });
  const slug = (await (await request.get(`/api/orders/${order.orderId}`)).json()).slug as string;

  await page.goto(`/g/${slug}`);
  // Exactly one, in the design's own frame, beside the opening words.
  await expect(page.locator(".ek-photo")).toHaveCount(1);
  await expect(page.locator(".ek-photo--cover img")).toBeVisible();
  // No screen of its own, and nothing in the rail leading to one.
  await expect(page.locator("#scene-photo")).toHaveCount(0);
  await expect(page.locator('.rail-step[data-key="photo"]')).toHaveCount(0);
});

test("a gift with no photograph shows no frame at all", async ({ request, page }) => {
  const draftId = await draft(request, { to: "Mumma", from: "Ananya", things: "One line." });
  const order = await (await request.post("/api/orders", { data: { draftId } })).json();
  await request.post("/api/dev/settle", { data: { orderId: order.orderId } });
  const slug = (await (await request.get(`/api/orders/${order.orderId}`)).json()).slug as string;

  await page.goto(`/g/${slug}`);
  await expect(page.locator(".ek-photo")).toHaveCount(0);
});
