import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { containsMetadataMarker, JpegRejected, looksLikeJpeg, sanitiseJpeg } from "@/lib/jpeg";

const fixture = (name: string) => readFileSync(path.join(process.cwd(), "tests/fixtures", name));

/**
 * The promise on the pricing page and in the privacy policy is that a photo
 * someone uploads does not carry where they were standing. These tests are
 * that promise, written so it fails loudly if the stripper ever regresses.
 */
describe("a photo loses everything except the picture", () => {
  const withGps = fixture("gps-photo.jpg");

  it("the fixture really does carry GPS, or this file proves nothing", () => {
    expect(withGps.includes(Buffer.from("Exif"))).toBe(true);
    expect(withGps.includes(Buffer.from("Phone X Pro Max"))).toBe(true);
    expect(containsMetadataMarker(withGps)).toBe(true);
  });

  it("strips the EXIF block, the GPS inside it and the camera model", () => {
    const clean = sanitiseJpeg(withGps);
    expect(containsMetadataMarker(clean.bytes)).toBe(false);
    expect(clean.bytes.includes(Buffer.from("Exif"))).toBe(false);
    expect(clean.bytes.includes(Buffer.from("Phone X Pro Max"))).toBe(false);
    expect(clean.bytes.includes(Buffer.from("CameraApp"))).toBe(false);
    expect(clean.bytes.includes(Buffer.from("private note"))).toBe(false);
    expect(clean.strippedSegments).toBeGreaterThan(0);
  });

  it("drops anything appended after the end of the image", () => {
    expect(withGps.includes(Buffer.from("APPENDED-PAYLOAD"))).toBe(true);
    const clean = sanitiseJpeg(withGps);
    expect(clean.bytes.includes(Buffer.from("APPENDED-PAYLOAD"))).toBe(false);
  });

  it("still ends with a proper end-of-image marker", () => {
    const { bytes } = sanitiseJpeg(withGps);
    expect(bytes.subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]));
    expect(bytes.subarray(-2)).toEqual(Buffer.from([0xff, 0xd9]));
  });

  it("reads the real dimensions out of the frame header", () => {
    const { width, height } = sanitiseJpeg(withGps);
    expect({ width, height }).toEqual({ width: 320, height: 240 });
  });

  it("keeps the compressed picture, so nothing is re-compressed", () => {
    const { bytes } = sanitiseJpeg(withGps);
    // The scan is copied verbatim: the output is smaller only by the metadata
    // and the appended junk, never by re-encoding.
    expect(bytes.length).toBeLessThan(withGps.length);
    expect(bytes.length).toBeGreaterThan(withGps.length / 2);
  });

  it("is idempotent — a second pass finds nothing left to remove", () => {
    const once = sanitiseJpeg(withGps);
    const twice = sanitiseJpeg(once.bytes);
    expect(twice.strippedSegments).toBe(0);
    expect(twice.bytes).toEqual(once.bytes);
  });

  it("handles a progressive JPEG, which has several scans", () => {
    const prog = fixture("gps-photo-progressive.jpg");
    const clean = sanitiseJpeg(prog);
    expect(containsMetadataMarker(clean.bytes)).toBe(false);
    expect(clean.bytes.includes(Buffer.from("Exif"))).toBe(false);
    expect({ w: clean.width, h: clean.height }).toEqual({ w: 320, h: 240 });
    expect(clean.bytes.subarray(-2)).toEqual(Buffer.from([0xff, 0xd9]));
  });
});

describe("what it refuses", () => {
  it("anything that is not a JPEG", () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(looksLikeJpeg(png)).toBe(false);
    expect(() => sanitiseJpeg(png)).toThrow(JpegRejected);
  });

  it("a JPEG header with nothing behind it", () => {
    expect(() => sanitiseJpeg(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toThrow(JpegRejected);
  });

  it("a truncated file", () => {
    const short = fixture("gps-photo.jpg").subarray(0, 40);
    expect(() => sanitiseJpeg(short)).toThrow(JpegRejected);
  });

  it("a CMYK image, whose colours depend on the segment we remove", () => {
    expect(() => sanitiseJpeg(fixture("cmyk.jpg"))).toThrow(/colour format/);
  });

  it("a declared size no machine should try to decode", () => {
    // 20000 x 20000 = 400 megapixels, which is a decompression bomb, not a photo.
    const bomb = Buffer.concat([
      Buffer.from([0xff, 0xd8]),
      Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, 0x4e, 0x20, 0x4e, 0x20, 0x03]),
      Buffer.alloc(9),
    ]);
    expect(() => sanitiseJpeg(bomb)).toThrow(/too large/);
  });
});
