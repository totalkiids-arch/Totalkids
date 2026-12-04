import { z } from "zod";

import { unavailableError } from "@/shared/lib/panel-errors";

import type { StoreWork, Work, WorkDraft, WorkPhoto } from "../domain/work";

/*
 * Traducción de /admin/works y /works (apps/api/openapi.yaml). Puro (sin
 * server-only ni Next.js) para poder probarlo. En el panel, un cuerpo
 * inesperado cuenta como API no disponible; en la tienda, como lista vacía.
 */

const ApiPhoto = z.object({
  id: z.string(),
  kind: z.enum(["image", "video"]),
  url: z.string(),
  alt: z.string(),
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
});

const ApiWork = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  commune: z.string().nullable(),
  sortOrder: z.number().int(),
  active: z.boolean(),
  visible: z.boolean(),
  photos: z.array(ApiPhoto),
});

const ApiWorkList = z.object({ items: z.array(ApiWork) });

const ApiPublicWorkList = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      description: z.string().nullable(),
      commune: z.string().nullable(),
      photos: z.array(ApiPhoto.omit({ id: true })),
    }),
  ),
});

function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw unavailableError(parsed.error);
  return parsed.data;
}

/**
 * Las fotos subidas se guardan en `${API_URL}/uploads/…`: la tienda y el panel
 * las piden a `/uploads/…` de Next (rewrite en next.config.ts). Así el
 * navegador no habla con la API y next/image puede optimizarlas (es una ruta
 * local). Una URL de otro origen queda igual.
 */
export function photoSrc(url: string, apiUrl: string): string {
  const prefix = `${apiUrl.replace(/\/+$/, "")}/uploads/`;
  return url.startsWith(prefix) ? `/uploads/${url.slice(prefix.length)}` : url;
}

const toPhoto = (p: z.infer<typeof ApiPhoto>, apiUrl: string): WorkPhoto => ({
  id: p.id,
  kind: p.kind,
  src: photoSrc(p.url, apiUrl),
  alt: p.alt,
  width: p.width,
  height: p.height,
});

const toWork = (w: z.infer<typeof ApiWork>, apiUrl: string): Work => ({
  id: w.id,
  title: w.title,
  description: w.description,
  commune: w.commune,
  order: w.sortOrder,
  active: w.active,
  visible: w.visible,
  photos: w.photos.map((p) => toPhoto(p, apiUrl)),
});

export const toWorkList = (body: unknown, apiUrl: string): Work[] =>
  parse(ApiWorkList, body).items.map((w) => toWork(w, apiUrl));

export const toAdminWork = (body: unknown, apiUrl: string): Work =>
  toWork(parse(ApiWork, body), apiUrl);

export const toAdminPhoto = (body: unknown, apiUrl: string): WorkPhoto =>
  toPhoto(parse(ApiPhoto, body), apiUrl);

export function toApiWorkBody(draft: WorkDraft) {
  return {
    title: draft.title,
    description: draft.description,
    commune: draft.commune,
    sortOrder: draft.order,
    active: draft.active,
  };
}

/** La API nombra el orden `sortOrder`; el formulario, `order`. */
export function toFormErrors(errors: Record<string, string>): Record<string, string> {
  const { sortOrder, ...rest } = errors;
  return sortOrder ? { ...rest, order: sortOrder } : rest;
}

/**
 * Trabajos del inicio: como máximo `limit`, en el orden de la API, y solo los
 * que traen al menos una foto. Un cuerpo inesperado da una lista vacía.
 */
export function toStoreWorks(body: unknown, apiUrl: string, limit: number): StoreWork[] {
  const parsed = ApiPublicWorkList.safeParse(body);
  if (!parsed.success) return [];
  return parsed.data.items
    .filter((w) => w.photos.length > 0)
    .slice(0, limit)
    .map((w) => ({
      id: w.id,
      title: w.title,
      description: w.description,
      commune: w.commune,
      photos: w.photos.map((p) => ({
        kind: p.kind,
        src: photoSrc(p.url, apiUrl),
        alt: p.alt,
        width: p.width,
        height: p.height,
      })),
    }));
}
