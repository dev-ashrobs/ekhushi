import { NextResponse } from "next/server";
import { readAnonId } from "@/lib/anon";
import { apiError, assertUuid, forbidden, notFound } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/guard";
import { requestLogger } from "@/lib/log";
import { photos } from "@/lib/photo-store";

/**
 * Takes the photograph back off a draft.
 *
 * "Remove" has to mean the bytes are deleted, not that the page stopped
 * pointing at them — otherwise someone who uploaded the wrong picture and
 * corrected it has left the wrong picture on our disk, reachable by anyone
 * who saw the id. Picking a different photo goes through here too.
 *
 * Only the person who uploaded it, and only while it is still a draft. Once
 * a gift is published its photograph is part of something a customer paid
 * for and possibly shared; removing that is a takedown, with a reason and an
 * audit line, not a DELETE anyone holding the id can send.
 */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const log = requestLogger("DELETE /api/photos/[id]");
  try {
    assertSameOrigin(req);
    const { id } = await params;
    assertUuid(id, "photo");

    const anon = await readAnonId();
    if (!anon) throw forbidden("No draft session");

    const owner = await photos.ownerOf(id);
    if (!owner) throw notFound("No such photo");
    if (owner !== anon) throw forbidden("Not your photo");

    const removed = await photos.deleteUnattached({ photoId: id, anonId: anon });
    if (!removed) throw forbidden("That photo belongs to a published gift.");

    log.info({ photoId: id }, "photo deleted at the owner's request");
    return NextResponse.json({ deleted: true }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return apiError(e);
  }
}
