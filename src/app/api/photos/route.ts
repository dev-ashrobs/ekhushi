import { NextResponse } from "next/server";
import { getOrSetAnonId } from "@/lib/anon";
import { apiError, badRequest, tooMany } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/guard";
import { containsMetadataMarker, JpegRejected, sanitiseJpeg } from "@/lib/jpeg";
import { requestLogger } from "@/lib/log";
import { MAX_UPLOAD_BYTES, photos, photoUrl } from "@/lib/photo-store";
import { clientIp, consume, LIMITS } from "@/lib/ratelimit";

/**
 * Takes the one optional photograph for a gift.
 *
 * The body is the image itself, not JSON and not a multipart form: there is
 * exactly one file, so there is nothing to parse a boundary for, and a raw
 * body is the one shape where "more than one file" cannot be expressed. The
 * single-photo rule is a property of the request format, not a check that
 * could be forgotten.
 *
 * What happens to the bytes, in order:
 *   1. size is refused before anything is read into memory where possible,
 *      and measured again afterwards because Content-Length can lie
 *   2. the file must actually be a JPEG — the browser converts whatever was
 *      chosen, so anything else did not come from our uploader
 *   3. every metadata segment is removed, which is where GPS coordinates,
 *      the camera model and the timestamp live
 *   4. only then is anything stored, and what is stored is the cleaned file.
 *      The upload as it arrived is never written anywhere.
 */
export async function POST(req: Request) {
  const log = requestLogger("POST /api/photos");
  try {
    assertSameOrigin(req);

    const gate = await consume(`photo:${clientIp(req)}`, LIMITS.photoUpload.limit, LIMITS.photoUpload.windowSec);
    if (!gate.ok) throw tooMany(gate.retryAfterSec);

    const declared = Number(req.headers.get("content-length") ?? "0");
    if (Number.isFinite(declared) && declared > MAX_UPLOAD_BYTES) {
      throw badRequest(`That photo is too big. The limit is ${Math.floor(MAX_UPLOAD_BYTES / (1024 * 1024))} MB.`);
    }

    const raw = Buffer.from(await req.arrayBuffer());
    if (raw.length > MAX_UPLOAD_BYTES) {
      throw badRequest(`That photo is too big. The limit is ${Math.floor(MAX_UPLOAD_BYTES / (1024 * 1024))} MB.`);
    }
    if (raw.length < 256) throw badRequest("That file is empty.");

    let clean;
    try {
      clean = sanitiseJpeg(raw);
    } catch (e) {
      if (e instanceof JpegRejected) throw badRequest(e.message);
      throw e;
    }

    // Belt and braces. If this ever fires, the stripper has a hole in it and
    // someone's location is about to be published — refuse rather than store.
    if (containsMetadataMarker(clean.bytes)) {
      log.error({}, "sanitised image still carries a metadata segment; refusing");
      throw badRequest("We couldn't process that photo. Try a different one.");
    }

    const anon = await getOrSetAnonId();
    const draftId = new URL(req.url).searchParams.get("draftId");
    const stored = await photos.put({
      anonId: anon,
      draftId: draftId && /^[0-9a-f-]{36}$/i.test(draftId) ? draftId : null,
      data: clean.bytes,
      width: clean.width,
      height: clean.height,
    });

    log.info(
      { photoId: stored.id, bytes: stored.bytes, stripped: clean.strippedSegments },
      "photo stored, metadata removed",
    );

    return NextResponse.json(
      { id: stored.id, url: photoUrl(stored.id), width: stored.width, height: stored.height, bytes: stored.bytes },
      { status: 201, headers: { "cache-control": "no-store" } },
    );
  } catch (e) {
    return apiError(e);
  }
}
