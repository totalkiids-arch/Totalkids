import { describe, expect, it } from "vitest";

import { detectVideo } from "../src/services/images/video-bytes.js";

const ftyp = (brand: string) => {
  const bytes = new Uint8Array(32);
  bytes.set([0, 0, 0, 24], 0);
  bytes.set(
    [..."ftyp"].map((c) => c.charCodeAt(0)),
    4,
  );
  bytes.set(
    [...brand].map((c) => c.charCodeAt(0)),
    8,
  );
  return bytes;
};

describe("detectVideo", () => {
  it("MP4 y MOV (ftyp) se guardan como mp4", () => {
    expect(detectVideo(ftyp("isom"))?.extension).toBe("mp4");
    expect(detectVideo(ftyp("qt  "))?.contentType).toBe("video/mp4");
  });

  it("descarta fotos HEIC/AVIF aunque usen ftyp", () => {
    expect(detectVideo(ftyp("heic"))).toBeNull();
    expect(detectVideo(ftyp("avif"))).toBeNull();
  });

  it("WebM por su DocType; un MKV o un texto no pasan", () => {
    const header = [0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x82, 0x84];
    const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
    expect(detectVideo(new Uint8Array([...header, ...ascii("webm")]))?.extension).toBe("webm");
    expect(detectVideo(new Uint8Array([...header, ...ascii("matroska")]))).toBeNull();
    expect(detectVideo(new TextEncoder().encode("hola, no soy un video"))).toBeNull();
  });
});
