import { AppError } from "../../lib/errors.js";
import type { ValidationIssue } from "../../lib/validation.js";
import {
  IMAGE_FORMAT_NOT_ALLOWED,
  IMAGE_MAX_BYTES,
  IMAGE_TOO_LARGE,
} from "../admin-catalog/schemas.js";
import { detectImage, type DetectedImage } from "./image-bytes.js";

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
