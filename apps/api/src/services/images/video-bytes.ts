/**
 * Reconoce un video por sus bytes iniciales (firma), no por la extensión ni por
 * el tipo que declara el navegador (RF-26). Para los trabajos realizados:
 *
 * - MP4 y MOV (contenedor ISO/QuickTime: caja `ftyp` en el byte 4). Se guardan
 *   como .mp4: los MOV de celular son H.264/HEVC en el mismo contenedor.
 * - WebM (EBML: 1A 45 DF A3 con DocType "webm").
 *
 * Las fotos AVIF/HEIC también usan `ftyp`: por su marca se descartan.
 */

export interface DetectedVideo {
  format: "mp4" | "webm";
  extension: "mp4" | "webm";
  contentType: "video/mp4" | "video/webm";
  width: null;
  height: null;
}

/** Marcas de `ftyp` de imágenes (AVIF/HEIF), que no son video. */
const IMAGE_BRANDS = new Set([
  "avif",
  "avis",
  "heic",
  "heix",
  "hevc",
  "heim",
  "heis",
  "mif1",
  "msf1",
]);

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(offset, offset + length));
}

export function detectVideo(bytes: Uint8Array): DetectedVideo | null {
  if (bytes.length >= 12 && ascii(bytes, 4, 4) === "ftyp") {
    const brand = ascii(bytes, 8, 4).trim().toLowerCase();
    if (!brand || IMAGE_BRANDS.has(brand)) return null;
    return { format: "mp4", extension: "mp4", contentType: "video/mp4", width: null, height: null };
  }
  const ebml = bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  // DocType "webm" en el encabezado EBML (un MKV dice "matroska" y no siempre se reproduce).
  if (ebml && ascii(bytes, 0, 64).includes("webm")) {
    return {
      format: "webm",
      extension: "webm",
      contentType: "video/webm",
      width: null,
      height: null,
    };
  }
  return null;
}
