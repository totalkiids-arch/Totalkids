import { AppError } from "../../lib/errors.js";
import type { ValidationIssue } from "../../lib/validation.js";
import {
  IMAGE_FORMAT_NOT_ALLOWED,
  IMAGE_MAX_BYTES,
  IMAGE_TOO_LARGE,
} from "../admin-catalog/schemas.js";
import { detectImage, type DetectedImage } from "./image-bytes.js";
import { detectVideo, type DetectedVideo } from "./video-bytes.js";

/**
 * Subidas de imágenes del panel (LN-12): lo que comparten las fotos de
 * productos y las de trabajos realizados. El archivo se valida por sus bytes
 * iniciales (no por la extensión ni el tipo declarado), con tope de 2 MB.
 */

export interface UploadedImage {
  bytes: Uint8Array;
  detected: DetectedImage;
}

/** Campo de texto del formulario multipart; vacío o ausente = undefined. */
export function formText(form: FormData, key: string): string | undefined {
  const value = form.get(key);
  return typeof value === "string" && value !== "" ? value : undefined;
}

/**
 * Lee el campo `file`: agrega a `issues` lo que falte o no sea válido y
 * devuelve null; si pesa más de 2 MB, responde 413 de inmediato.
 */
export async function readImageFile(
  form: FormData,
  issues: ValidationIssue[],
): Promise<UploadedImage | null> {
  const entry = form.get("file");
  if (!(entry instanceof File)) {
    issues.push({ location: "body", path: "file", message: "Elige una imagen JPG, PNG o WebP." });
    return null;
  }
  if (entry.size > IMAGE_MAX_BYTES) {
    throw new AppError(413, "PAYLOAD_TOO_LARGE", IMAGE_TOO_LARGE);
  }
  const bytes = new Uint8Array(await entry.arrayBuffer());
  if (bytes.length === 0) {
    issues.push({ location: "body", path: "file", message: "El archivo está vacío." });
    return null;
  }
  const detected = detectImage(bytes);
  if (!detected) {
    issues.push({ location: "body", path: "file", message: IMAGE_FORMAT_NOT_ALLOWED });
    return null;
  }
  return { bytes, detected };
}

/** Foto o video de un trabajo realizado, validado por sus bytes. */
export type UploadedMedia =
  | { kind: "image"; bytes: Uint8Array; detected: DetectedImage }
  | { kind: "video"; bytes: Uint8Array; detected: DetectedVideo };

/**
 * Lee el campo `file` de una subida de trabajos realizados: una foto (JPG, PNG o
 * WebP, hasta 2 MB) o un video (MP4/MOV o WebM, hasta `videoMaxBytes`). Lo que
 * falte o no sea válido va a `issues` (devuelve null); si pesa de más, 413.
 */
export async function readMediaFile(
  form: FormData,
  issues: ValidationIssue[],
  limits: { videoMaxBytes: number; videoTooLarge: string; formatNotAllowed: string },
): Promise<UploadedMedia | null> {
  const entry = form.get("file");
  if (!(entry instanceof File)) {
    issues.push({ location: "body", path: "file", message: "Elige una foto o un video." });
    return null;
  }
  if (entry.size > limits.videoMaxBytes) {
    throw new AppError(413, "PAYLOAD_TOO_LARGE", limits.videoTooLarge);
  }
  const bytes = new Uint8Array(await entry.arrayBuffer());
  if (bytes.length === 0) {
    issues.push({ location: "body", path: "file", message: "El archivo está vacío." });
    return null;
  }
  const image = detectImage(bytes);
  if (image) {
    if (bytes.length > IMAGE_MAX_BYTES)
      throw new AppError(413, "PAYLOAD_TOO_LARGE", IMAGE_TOO_LARGE);
    return { kind: "image", bytes, detected: image };
  }
  const video = detectVideo(bytes);
  if (video) return { kind: "video", bytes, detected: video };
  issues.push({ location: "body", path: "file", message: limits.formatNotAllowed });
  return null;
}
