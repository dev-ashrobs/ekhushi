import { assertUuid } from "@/lib/errors";
import { photos } from "@/lib/photo-store";

/**
 * Serves one gift's photograph.
 *
 * Reached by an unguessable id and nothing else. That is the same access
 * rule the gift link itself has — whoever holds the link can see the gift,
 * and a photo inside a gift cannot be more private than the page it sits on.
 * There is no listing, no sequential id and no filename, so the only way to
 * one is to have been given it.
 *
 * Immutable on purpose: the bytes behind an id never change, because
 * replacing the photo creates a new row and a new id. So this can be cached
 * at the edge and in the browser forever, and a published gift's photo costs
 * the database one read in its whole life rather than one per viewer.
 */
export const dynamic = "force-dynamic";

const GONE = new Response("Not found", {
  status: 404,
  headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
});

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    assertUuid(id, "photo");
  } catch {
    return GONE.clone();
  }

  const photo = await photos.get(id);
  if (!photo) return GONE.clone();

  return new Response(new Uint8Array(photo.data), {
    headers: {
      "content-type": photo.mime,
      "content-length": String(photo.data.length),
      "cache-control": "public, max-age=31536000, immutable",
      // The body is an image and must never be interpreted as anything else.
      "x-content-type-options": "nosniff",
      "content-disposition": "inline",
      "content-security-policy": "default-src 'none'; sandbox; frame-ancestors 'none'",
      "cross-origin-resource-policy": "same-origin",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}
