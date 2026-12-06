import { z } from "zod";

import { IMAGE_ALT_MAX } from "../admin-catalog/schemas.js";

/**
 * Entradas de «Trabajos realizados» (panel, solo Administrador). zod valida la
 * forma (tipos, enteros, uuid); los largos y rangos con los textos del panel
 * viven en works.ts, porque en un PATCH se revisan contra lo ya guardado.
 */

export const WORK_TITLE_MAX = 80;
export const WORK_DESCRIPTION_MAX = 300;
export const WORK_COMMUNE_MAX = 60;
export const WORK_ORDER_MIN = 1;
export const WORK_ORDER_MAX = 99;
/** Fotos y videos por trabajo: la tienda muestra los que tienen al menos uno. */
export const WORK_PHOTOS_MAX = 8;
/** Un video pesa más que una foto (2 MB): hasta 50 MB, unos 30 s en 1080p. */
export const WORK_VIDEO_MAX_BYTES = 50 * 1024 * 1024;
/** Cuerpo multipart completo de la subida: el video más los campos de texto. */
export const WORK_MEDIA_UPLOAD_MAX_BYTES = WORK_VIDEO_MAX_BYTES + 64 * 1024;
export const WORK_VIDEO_TOO_LARGE = "El video pesa más de 50 MB. Usa uno más corto o más liviano.";
export const WORK_MEDIA_FORMAT_NOT_ALLOWED =
  "Formato no permitido: usa una foto JPG, PNG o WebP o un video MP4, MOV o WebM.";
export const WORK_PHOTO_ALT_MAX = IMAGE_ALT_MAX;

export const workParams = z.object({ id: z.uuid("Identificador inválido") });

export const workPhotoParams = z.object({
  id: z.uuid("Identificador inválido"),
  photoId: z.uuid("Identificador inválido"),
});

const ORDER_MESSAGE = `El orden debe ser un número entero entre ${String(WORK_ORDER_MIN)} y ${String(WORK_ORDER_MAX)}.`;

const workFields = {
  title: z.string({ error: "Escribe el título del trabajo." }).max(400),
  /** "" o null = sin descripción. */
  description: z.string("La descripción debe ser texto.").max(1000).nullable().optional(),
  /** "" o null = sin comuna. */
  commune: z.string("La comuna debe ser texto.").max(400).nullable().optional(),
  sortOrder: z.number({ error: ORDER_MESSAGE }).int(ORDER_MESSAGE).min(-1_000_000).max(1_000_000),
  active: z.boolean("Indica si el trabajo queda activo.").optional(),
};

export const createWorkBody = z.strictObject(workFields);
export type CreateWorkInput = z.output<typeof createWorkBody>;

export const updateWorkBody = z
  .strictObject(workFields)
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Envía al menos un campo para modificar.");
export type UpdateWorkInput = z.output<typeof updateWorkBody>;

export const reorderWorksBody = z.strictObject({
  workIds: z.array(z.uuid("Trabajo inválido")).min(1).max(500),
});

const photoAlt = z
  .string({ error: "Describe la foto para quien no puede verla." })
  .trim()
  .min(1, "Describe la foto para quien no puede verla.")
  .max(
    WORK_PHOTO_ALT_MAX,
    `La descripción admite como máximo ${String(WORK_PHOTO_ALT_MAX)} caracteres.`,
  );

/** Campos de texto del formulario multipart de una foto. */
export const workPhotoUploadFields = z.object({ alt: photoAlt });
export type WorkPhotoUploadFields = z.output<typeof workPhotoUploadFields>;

export const updateWorkPhotoBody = z.strictObject({ alt: photoAlt });
export type UpdateWorkPhotoInput = z.output<typeof updateWorkPhotoBody>;

export const reorderWorkPhotosBody = z.strictObject({
  photoIds: z.array(z.uuid("Foto inválida")).min(1).max(WORK_PHOTOS_MAX),
});
