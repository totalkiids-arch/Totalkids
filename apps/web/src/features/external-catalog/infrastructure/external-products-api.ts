import { z } from "zod";

import { unavailableError } from "@/shared/lib/panel-errors";

import {
  EXTERNAL_SOURCES,
  EXTERNAL_STATUSES,
  SYNC_STATUSES,
  type ExternalPage,
} from "../domain/external-product";

/*
 * Traducción de GET /admin/external-products (apps/api/openapi.yaml) al panel.
 * Puro (sin server-only ni Next.js) para poder probarlo. Un cuerpo inesperado
 * cuenta como API no disponible. Los enlaces se aceptan solo si son https.
 */

const httpsUrl = z.string().refine((value) => {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
});

const count = z.number().int().min(0);

const ApiProduct = z.object({
  id: z.string(),
  source: z.enum(EXTERNAL_SOURCES),
  sourceLabel: z.string(),
  url: httpsUrl,
  name: z.string(),
  originCategory: z.string().nullable(),
  sku: z.string().nullable(),
  price: z.number().int().nullable(),
  previousPrice: z.number().int().nullable(),
  priceDropped: z.boolean(),
  priceNote: z.string().nullable(),
  dimensions: z.string().nullable(),
  imageUrl: httpsUrl.nullable().catch(null),
  // Fotos que no sean https se descartan una a una (no invalidan el mueble).
  imageUrls: z
    .array(z.unknown())
    .default([])
    .transform((list) => list.filter((u): u is string => httpsUrl.safeParse(u).success)),
  description: z.string().nullable().default(null),
  details: z.array(z.object({ label: z.string(), value: z.string() })).default([]),
  status: z.enum(EXTERNAL_STATUSES),
  lastSeenAt: z.string(),
  priceChangedAt: z.string().nullable(),
  importedProductId: z.string().nullable(),
});

const ApiPage = z.object({
  items: z.array(ApiProduct),
  meta: z.object({ page: z.number().int(), total: z.number().int(), totalPages: z.number().int() }),
  counts: z.object(
    Object.fromEntries(EXTERNAL_STATUSES.map((s) => [s, count])) as Record<
      (typeof EXTERNAL_STATUSES)[number],
      typeof count
    >,
  ),
  sources: z.array(
    z.object({
      source: z.enum(EXTERNAL_SOURCES),
      label: z.string(),
      domain: z.string(),
      lastRun: z
        .object({
          status: z.enum(SYNC_STATUSES),
          statusLabel: z.string(),
          finishedAt: z.string(),
          found: count,
          created: count,
          gone: count,
          error: z.string().nullable(),
        })
        .nullable(),
      // Opcionales para tolerar una API anterior a «Revisar ahora».
      pending: z
        .object({ status: z.enum(["queued", "running"]), requestedAt: z.string() })
        .nullable()
        .default(null),
      availableAt: z.string().nullable().default(null),
    }),
  ),
});

export function toExternalPage(body: unknown): ExternalPage {
  const parsed = ApiPage.safeParse(body);
  if (!parsed.success) throw unavailableError(parsed.error);
  const { items, meta, counts, sources } = parsed.data;
  return {
    rows: items,
    counts,
    sources,
    total: meta.total,
    page: meta.page,
    pageCount: Math.max(1, meta.totalPages),
  };
}

const ApiSync = z.object({ queued: z.array(z.enum(EXTERNAL_SOURCES)) });

/** Cuántos sitios quedaron en cola, de POST /admin/external-products/sync. */
export function toQueuedCount(body: unknown): number {
  const parsed = ApiSync.safeParse(body);
  if (!parsed.success) throw unavailableError(parsed.error);
  return parsed.data.queued.length;
}

const ApiDraft = z.object({ productId: z.string().regex(/^[0-9a-f-]{36}$/i) });

/** productId de POST /admin/external-products/{id}/draft. */
export function toDraftProductId(body: unknown): string {
  const parsed = ApiDraft.safeParse(body);
  if (!parsed.success) throw unavailableError(parsed.error);
  return parsed.data.productId;
}
