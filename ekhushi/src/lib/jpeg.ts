/**
 * Strips everything from a JPEG except the picture.
 *
 * A photo taken on a phone carries an APP1 segment holding EXIF, and EXIF
 * routinely holds the GPS coordinates where the shot was taken, the device
 * that took it, and the exact second. A gift page is public to anyone who has
 * the link. None of that may travel with it.
 *
 * The browser already re-encodes the chosen photo through a canvas before
 * upload, which by itself produces a file with no EXIF. This exists because
 * the browser is the one part of the system we do not control: the request can
 * be replayed by hand with the original file attached. So the server assumes
 * the bytes are hostile and rebuilds the file from the segments it recognises,
 * keeping only the ones a decoder needs to draw the image.
 *
 * Deliberately not a dependency, and deliberately not an image library. This
 * neither decodes nor re-compresses — the entropy-coded scan is copied
 * verbatim, so the picture is bit-for-bit the one that was uploaded and there
 * is no generational quality loss. The whole job is walking a list of
 * segments and dropping the ones that are metadata.
 */

export class JpegRejected extends Error {}

const SOI = 0xd8;
const EOI = 0xd9;
const SOS = 0xda;
const APP0 = 0xe0;
const APP15 = 0xef;
const COM = 0xfe;
const DHT = 0xc4;
const JPG = 0xc8;
const DAC = 0xcc;

/** Frame headers. Everything in C0–CF except C4, C8 and CC carries dimensions. */
function isStartOfFrame(marker: number): boolean {
  return marker >= 0xc0 && marker <= 0xcf && marker !== DHT && marker !== JPG && marker !== DAC;
}

/** Metadata. APP1 is EXIF (and therefore GPS); APP2 can be ICC or a whole second image. */
function isMetadata(marker: number): boolean {
  return (marker >= APP0 && marker <= APP15) || marker === COM;
}

/** Standalone markers: two bytes, no length, no payload. */
function isStandalone(marker: number): boolean {
  return marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7);
}

export type CleanJpeg = {
  bytes: Buffer;
  width: number;
  height: number;
  /** How many metadata segments were thrown away. 0 for a file we produced. */
  strippedSegments: number;
};

export function looksLikeJpeg(buf: Buffer): boolean {
  return buf.length > 3 && buf[0] === 0xff && buf[1] === SOI;
}

/**
 * Rebuilds `input` as a JPEG containing only image data.
 *
 * Throws JpegRejected for anything that is not a plain photographic JPEG. The
 * caller turns that into a 400: we would rather refuse an unusual file than
 * store bytes we could not fully account for.
 */
export function sanitiseJpeg(input: Buffer, opts: { maxPixels?: number } = {}): CleanJpeg {
  const maxPixels = opts.maxPixels ?? 40_000_000;

  if (!looksLikeJpeg(input)) throw new JpegRejected("That file is not a JPEG.");

  const out: Buffer[] = [Buffer.from([0xff, SOI])];
  let width = 0;
  let height = 0;
  let strippedSegments = 0;
  let i = 2;

  while (i < input.length) {
    if (input[i] !== 0xff) throw new JpegRejected("That image file is damaged.");

    // Padding: a run of 0xFF bytes before a marker is legal.
    let j = i;
    while (j < input.length && input[j] === 0xff) j++;
    if (j >= input.length) throw new JpegRejected("That image file is truncated.");

    const marker = input[j]!;
    i = j + 1;

    if (marker === EOI) {
      out.push(Buffer.from([0xff, EOI]));
      break;
    }

    if (isStandalone(marker)) {
      out.push(Buffer.from([0xff, marker]));
      continue;
    }

    if (i + 2 > input.length) throw new JpegRejected("That image file is truncated.");
    const length = input.readUInt16BE(i);
    // The length field counts itself, so anything under two bytes is nonsense.
    if (length < 2 || i + length > input.length) throw new JpegRejected("That image file is damaged.");
    const payload = input.subarray(i + 2, i + length);

    if (isStartOfFrame(marker)) {
      // precision(1) height(2) width(2) components(1)
      if (payload.length < 6) throw new JpegRejected("That image file is damaged.");
      height = payload.readUInt16BE(1);
      width = payload.readUInt16BE(3);
      const components = payload[5]!;
      // Greyscale or YCbCr only. A 4-component file is CMYK or YCCK, whose
      // colours are only interpretable via the Adobe APP14 segment this
      // function removes — so it would come out looking inverted. Refuse it
      // rather than hand someone back a ruined photograph.
      if (components !== 1 && components !== 3) {
        throw new JpegRejected("That image is in a colour format we can't use. Save it as a normal JPEG and try again.");
      }
      if (width < 1 || height < 1) throw new JpegRejected("That image has no size.");
      if (width * height > maxPixels) throw new JpegRejected("That image is too large.");
    }

    if (isMetadata(marker)) {
      strippedSegments++;
      i += length;
      continue;
    }

    out.push(Buffer.from([0xff, marker]));
    const lengthBytes = Buffer.alloc(2);
    lengthBytes.writeUInt16BE(length, 0);
    out.push(lengthBytes, Buffer.from(payload));
    i += length;

    if (marker === SOS) {
      // Everything from here is entropy-coded scan data with no length field.
      // Copy it verbatim up to the final EOI, which is also where a file can
      // hide appended junk — a second image, an archive, a payload for some
      // other parser. Dropping the tail is the point.
      const end = findEndOfImage(input, i);
      out.push(Buffer.from(input.subarray(i, end)));
      out.push(Buffer.from([0xff, EOI]));
      break;
    }
  }

  if (!width || !height) throw new JpegRejected("That image file has no picture in it.");

  return { bytes: Buffer.concat(out), width, height, strippedSegments };
}

/**
 * Finds the EOI that closes the scan.
 *
 * Inside scan data a literal 0xFF byte is written as FF 00, and restart
 * markers FFD0–FFD7 appear between blocks. Neither ends the image. A
 * progressive JPEG also starts further scans (FFDA) and may carry more tables,
 * so anything that is not EOI is simply passed over.
 */
function findEndOfImage(buf: Buffer, from: number): number {
  for (let k = from; k < buf.length - 1; k++) {
    if (buf[k] !== 0xff) continue;
    const next = buf[k + 1]!;
    if (next === 0x00 || next === 0xff) continue;
    if (next >= 0xd0 && next <= 0xd7) continue;
    if (next === EOI) return k;
  }
  return buf.length;
}

/**
 * True if the bytes still contain an EXIF or XMP block.
 *
 * Used by the tests to make the promise checkable rather than assumed, and
 * cheap enough to run as a last assertion before anything is stored.
 */
export function containsMetadataMarker(buf: Buffer): boolean {
  for (let i = 0; i < buf.length - 1; i++) {
    if (buf[i] !== 0xff) continue;
    const m = buf[i + 1]!;
    if (isMetadata(m)) return true;
    // Stop at the scan: past this point 0xFF pairs are compressed data, not
    // markers, and a coincidental FFE1 there is not a real APP1 segment.
    if (m === SOS) return false;
  }
  return false;
}
