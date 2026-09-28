import { and, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { db, schema } from "@/db";

/**
 * Where the one photograph a gift may carry actually lives.
 *
 * Everything above this file deals in a photo id and never in a bucket, a
 * key or a connection. Today the bytes are rows in Postgres, which is what
 * lets the whole feature ship without a second vendor, a set of access keys
 * or another thing that can be misconfigured into being public. When the
 * table gets heavy — a few gigabytes is the point to start thinking, not
 * panicking — `dbStore` below is replaced by an object-storage
 * implementation of the same six methods and nothing else changes.
 *
 * The one rule a replacement must keep: `put` accepts only bytes that have
 * already been through sanitiseJpeg. Storage does not sanitise; it stores.
 */

/** One photo per gift. Stated once, here, so it cannot drift between layers. */
export const PHOTOS_PER_GIFT = 1;

/**
 * Ceiling on an upload, after the browser has resized it.
 *
 * A 1600px JPEG off a phone lands around 200–400 KB. Three megabytes is
 * generous room for an unusual picture and still small enough that a bad
 * actor cannot fill the database between two rate-limit windows.
 */
export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

/** The longest edge the browser resizes to before uploading. */
export const MAX_EDGE_PX = 1600;

export type StoredPhoto = {
  id: string;
  mime: string;
  bytes: number;
  width: number;
  height: number;
};

export type PhotoBlob = StoredPhoto & { data: Buffer };

export type PhotoStore = {
  put(input: {
    anonId: string;
    draftId?: string | null;
    /** Already sanitised. See src/lib/jpeg.ts. */
    data: Buffer;
    width: number;
    height: number;
  }): Promise<StoredPhoto>;
  get(id: string): Promise<PhotoBlob | null>;
  /** Owner check for a photo still attached to a draft rather than a gift. */
  ownerOf(id: string): Promise<string | null>;
  /** Called when a draft becomes a gift, so the orphan sweep leaves it alone. */
  attachToGift(input: { photoId: string; giftId: string }): Promise<void>;
  /**
   * Removes a photo that is still only on a draft. Used when someone taps
   * Remove, or picks a different picture — "gone" should mean the bytes are
   * gone, not that the page stopped linking to them. Refuses once the photo
   * belongs to a published gift, which is a takedown rather than an edit.
   */
  deleteUnattached(input: { photoId: string; anonId: string }): Promise<boolean>;
  deleteForGift(giftId: string): Promise<number>;
  /** Uploads that never became a gift. */
  deleteOrphansOlderThan(cutoff: Date): Promise<number>;
  totalBytes(): Promise<number>;
};

const dbStore: PhotoStore = {
  async put({ anonId, draftId, data, width, height }) {
    const [row] = await db
      .insert(schema.giftPhotos)
      .values({
        anonId,
        draftId: draftId ?? null,
        mime: "image/jpeg",
        bytes: data.length,
        width,
        height,
        data,
      })
      .returning({
        id: schema.giftPhotos.id,
        mime: schema.giftPhotos.mime,
        bytes: schema.giftPhotos.bytes,
        width: schema.giftPhotos.width,
        height: schema.giftPhotos.height,
      });
    return row!;
  },

  async get(id) {
    const [row] = await db.select().from(schema.giftPhotos).where(eq(schema.giftPhotos.id, id));
    if (!row) return null;
    return {
      id: row.id,
      mime: row.mime,
      bytes: row.bytes,
      width: row.width,
      height: row.height,
      data: Buffer.from(row.data),
    };
  },

  async ownerOf(id) {
    const [row] = await db
      .select({ anonId: schema.giftPhotos.anonId })
      .from(schema.giftPhotos)
      .where(eq(schema.giftPhotos.id, id));
    return row?.anonId ?? null;
  },

  async attachToGift({ photoId, giftId }) {
    await db.update(schema.giftPhotos).set({ giftId }).where(eq(schema.giftPhotos.id, photoId));
  },

  async deleteUnattached({ photoId, anonId }) {
    const rows = await db
      .delete(schema.giftPhotos)
      .where(
        and(
          eq(schema.giftPhotos.id, photoId),
          eq(schema.giftPhotos.anonId, anonId),
          isNull(schema.giftPhotos.giftId),
        ),
      )
      .returning({ id: schema.giftPhotos.id });
    return rows.length > 0;
  },

  async deleteForGift(giftId) {
    const rows = await db
      .delete(schema.giftPhotos)
      .where(eq(schema.giftPhotos.giftId, giftId))
      .returning({ id: schema.giftPhotos.id });
    return rows.length;
  },

  async deleteOrphansOlderThan(cutoff) {
    const rows = await db
      .delete(schema.giftPhotos)
      .where(and(isNull(schema.giftPhotos.giftId), lt(schema.giftPhotos.createdAt, cutoff)))
      .returning({ id: schema.giftPhotos.id });
    return rows.length;
  },

  async totalBytes() {
    const r = await db.execute<{ n: string }>(sql`select coalesce(sum(bytes),0)::text as n from gift_photos`);
    return Number(r.rows[0]?.n ?? 0);
  },
};

export const photos: PhotoStore = dbStore;

/** Where a browser fetches the photo from. Opaque id, no filename, no path. */
export function photoUrl(id: string): string {
  return `/p/${id}`;
}

/**
 * Pulls the photo id out of a draft or gift's stored content.
 *
 * Only one is ever read, whatever the content happens to contain. A request
 * edited by hand to carry an array of ids still produces one photograph,
 * because this is the only function that ever looks.
 */
export function photoIdFrom(content: Record<string, unknown> | null | undefined): string | null {
  const raw = content?.photoId;
  if (typeof raw !== "string") return null;
  const id = raw.trim();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : null;
}

/** Deletes several gifts' photos at once, for the expiry and takedown sweeps. */
export async function deletePhotosForGifts(giftIds: string[]): Promise<number> {
  if (!giftIds.length) return 0;
  const rows = await db
    .delete(schema.giftPhotos)
    .where(inArray(schema.giftPhotos.giftId, giftIds))
    .returning({ id: schema.giftPhotos.id });
  return rows.length;
}
