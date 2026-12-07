import { z } from "zod";

import type {
  ExternalPriceChange,
  ExternalProduct,
  ExternalSyncRun,
  Prisma,
} from "../../generated/prisma/client.js";
import type {
  ExternalProductStatus,
  ExternalSource,
  ExternalSyncStatus,
} from "../../generated/prisma/enums.js";
import { errors } from "../../lib/errors.js";
import { paginationQuery, pageMeta, pageWindow, type PageMeta } from "../../lib/pagination.js";
import type { PrismaClient } from "../../lib/prisma.js";
import { writeAudit, type Actor } from "../audit.js";
import { activeSyncRequests, availableAt } from "./sync-requests.js";
import { EXTERNAL_SOURCES, SOURCE_INFO } from "./sources.js";

/**
 * Catálogo externo Línea JUNJI en el panel: listado, detalle y revisión.
 * Solo Administrador, como el resto del catálogo. Es referencia interna: nada
 * de esto se muestra en la tienda.
 */

export const EXTERNAL_STATUSES = ["new", "reviewed", "imported", "discarded", "gone"] as const;

export const EXTERNAL_STATUS_LABEL: Record<ExternalProductStatus, string> = {
  new: "Nuevo",
  reviewed: "Revisado",
  imported: "Pasado a la tienda",
  discarded: "Descartado",
  gone: "Ya no está en el sitio",
};

export const SYNC_STATUS_LABEL: Record<ExternalSyncStatus, string> = {
  ok: "Revisado",
  error: "Falló la revisión",
  blocked: "El sitio no permite la lectura",
};

export const EXTERNAL_MESSAGES = {
  notFound: "Ese mueble ya no existe en el catálogo externo.",
  imported: "Este mueble ya está en tu catálogo: edítalo desde Productos.",
  same: "El mueble ya tiene ese estado.",
} as const;

// ── Esquemas ─────────────────────────────────────────────────────────────────

export const externalParams = z.object({ id: z.uuid("Mueble inválido") });

export const externalListQuery = paginationQuery.extend({
  source: z.enum(EXTERNAL_SOURCES, "Empresa inválida").optional(),
  status: z.enum(EXTERNAL_STATUSES, "Estado inválido").optional(),
  /** Parte del nombre o del SKU. */
  q: z.string().trim().max(80).optional(),
});
export type ExternalListQuery = z.output<typeof externalListQuery>;

/** Desde el panel solo se revisa, descarta o vuelve a «nuevo»; «pasado a la tienda» tiene su acción. */
export const externalStatusBody = z.strictObject({
  status: z.enum(["new", "reviewed", "discarded"], "Elige un estado de la lista."),
});

// ── Respuestas ───────────────────────────────────────────────────────────────

export interface ExternalProductDto {
  id: string;
  source: ExternalSource;
  sourceLabel: string;
  url: string;
  name: string;
  originCategory: string | null;
  sku: string | null;
  /** null = a cotizar. */
  price: number | null;
  previousPrice: number | null;
  /** Bajó respecto del precio anterior. */
  priceDropped: boolean;
  currency: string;
  priceNote: string | null;
  dimensions: string | null;
  materials: string | null;
  imageUrl: string | null;
  /** Todas las fotos del sitio de origen (enlazadas, no descargadas). */
  imageUrls: string[];
  /** Descripción del sitio de origen, con párrafos separados por una línea en blanco. */
  description: string | null;
  /** Atributos u opciones del sitio de origen. */
  details: { label: string; value: string }[];
  status: ExternalProductStatus;
  statusLabel: string;
  firstSeenAt: string;
  lastSeenAt: string;
  priceChangedAt: string | null;
  importedProductId: string | null;
}

const iso = (d: Date | null) => (d ? d.toISOString() : null);

/** Detalles guardados como JSON: solo los pares { label, value } de texto. */
export function detailList(value: unknown): { label: string; value: string }[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((d: unknown) => {
    const item = d as { label?: unknown; value?: unknown } | null;
    return typeof item?.label === "string" && typeof item.value === "string"
      ? [{ label: item.label, value: item.value }]
      : [];
  });
}

export function externalProductDto(p: ExternalProduct): ExternalProductDto {
  return {
    id: p.id,
    source: p.source,
    sourceLabel: SOURCE_INFO[p.source].label,
    url: p.url,
    name: p.name,
    originCategory: p.originCategory,
    sku: p.sku,
    price: p.price,
    previousPrice: p.previousPrice,
    priceDropped: p.price !== null && p.previousPrice !== null && p.price < p.previousPrice,
    currency: p.currency,
    priceNote: p.priceNote,
    dimensions: p.dimensions,
    materials: p.materials,
    imageUrl: p.imageUrl,
    imageUrls: p.imageUrls.length > 0 ? p.imageUrls : p.imageUrl ? [p.imageUrl] : [],
    description: p.description,
    details: detailList(p.details),
    status: p.status,
    statusLabel: EXTERNAL_STATUS_LABEL[p.status],
    firstSeenAt: p.firstSeenAt.toISOString(),
    lastSeenAt: p.lastSeenAt.toISOString(),
    priceChangedAt: iso(p.priceChangedAt),
    importedProductId: p.importedProductId,
  };
}

export interface ExternalSourceSummary {
  source: ExternalSource;
  label: string;
  domain: string;
  /** Última revisión del sitio; null si nunca se revisó. */
  lastRun: {
    status: ExternalSyncStatus;
    statusLabel: string;
    finishedAt: string;
    found: number;
    created: number;
    gone: number;
    error: string | null;
  } | null;
  /** Revisión pedida desde el panel que aún no termina; null si no hay. */
  pending: { status: "queued" | "running"; requestedAt: string } | null;
  /** Desde cuándo se puede pedir otra revisión (espera tras la última); null si ya se puede. */
  availableAt: string | null;
}

function runSummary(run: ExternalSyncRun | undefined): ExternalSourceSummary["lastRun"] {
  if (!run) return null;
  return {
    status: run.status,
    statusLabel: SYNC_STATUS_LABEL[run.status],
    finishedAt: run.finishedAt.toISOString(),
    found: run.found,
    created: run.created,
    gone: run.gone,
    error: run.error,
  };
}

function pendingSummary(
  request: { status: "queued" | "running"; requestedAt: Date } | undefined,
): ExternalSourceSummary["pending"] {
  return request
    ? { status: request.status, requestedAt: request.requestedAt.toISOString() }
    : null;
}

// ── Casos de uso ─────────────────────────────────────────────────────────────

function where(
  query: Omit<ExternalListQuery, "page" | "pageSize">,
): Prisma.ExternalProductWhereInput {
  return {
    ...(query.source ? { source: query.source } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.q
      ? {
          OR: [
            { name: { contains: query.q, mode: "insensitive" } },
            { sku: { contains: query.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
}

/**
 * Listado: los nuevos primero, luego por última vez visto. `counts` por estado
 * (con los filtros de empresa y búsqueda) y el resumen de la última revisión de
 * cada sitio.
 */
export async function listExternalProducts(
  db: Pick<PrismaClient, "externalProduct" | "externalSyncRun" | "externalSyncRequest">,
  query: ExternalListQuery,
  now = new Date(),
): Promise<{
  items: ExternalProductDto[];
  meta: PageMeta;
  counts: Record<ExternalProductStatus, number>;
  sources: ExternalSourceSummary[];
}> {
  const filtered = where(query);
  const [total, rows, grouped, runs, pending] = await Promise.all([
    db.externalProduct.count({ where: filtered }),
    db.externalProduct.findMany({
      where: filtered,
      orderBy: [{ status: "asc" }, { lastSeenAt: "desc" }, { name: "asc" }],
      ...pageWindow(query),
    }),
    db.externalProduct.groupBy({
      by: ["status"],
      where: where({ source: query.source, q: query.q }),
      _count: { _all: true },
    }),
    // La última revisión de cada sitio.
    Promise.all(
      EXTERNAL_SOURCES.map((source) =>
        db.externalSyncRun.findFirst({ where: { source }, orderBy: { finishedAt: "desc" } }),
      ),
    ),
    activeSyncRequests(db),
  ]);
  const counts = Object.fromEntries(EXTERNAL_STATUSES.map((s) => [s, 0])) as Record<
    ExternalProductStatus,
    number
  >;
  for (const g of grouped) counts[g.status] = g._count._all;
  return {
    items: rows.map(externalProductDto),
    meta: pageMeta(total, query),
    counts,
    sources: EXTERNAL_SOURCES.map((source, i) => ({
      source,
      ...SOURCE_INFO[source],
      lastRun: runSummary(runs[i] ?? undefined),
      pending: pendingSummary(pending.get(source)),
      availableAt: availableAt(runs[i] ?? null, now)?.toISOString() ?? null,
    })),
  };
}

export type ExternalProductDetail = ExternalProductDto & {
  /** Del más reciente al más antiguo (hasta 20). */
  priceHistory: { price: number | null; observedAt: string }[];
};

export async function getExternalProduct(
  db: Pick<PrismaClient, "externalProduct">,
  id: string,
): Promise<ExternalProductDetail> {
  const product = await db.externalProduct.findUnique({
    where: { id },
    include: { priceHistory: { orderBy: { observedAt: "desc" }, take: 20 } },
  });
  if (!product) throw errors.notFound(EXTERNAL_MESSAGES.notFound);
  return {
    ...externalProductDto(product),
    priceHistory: product.priceHistory.map((h: ExternalPriceChange) => ({
      price: h.price,
      observedAt: h.observedAt.toISOString(),
    })),
  };
}

/** Revisar, descartar o volver a «nuevo», con auditoría. */
export function setExternalStatus(
  prisma: Pick<PrismaClient, "$transaction">,
  id: string,
  status: "new" | "reviewed" | "discarded",
  actor: Actor,
  requestId?: string,
): Promise<ExternalProductDto> {
  return prisma.$transaction(async (tx) => {
    const product = await tx.externalProduct.findUnique({ where: { id } });
    if (!product) throw errors.notFound(EXTERNAL_MESSAGES.notFound);
    if (product.status === "imported") {
      throw errors.conflict(EXTERNAL_MESSAGES.imported, { field: "status" });
    }
    if (product.status === status)
      throw errors.conflict(EXTERNAL_MESSAGES.same, { field: "status" });
    const saved = await tx.externalProduct.update({ where: { id }, data: { status } });
    await writeAudit(
      tx,
      actor,
      {
        action: "external_product.status_changed",
        resourceType: "external_product",
        resourceId: id,
        details: {
          summary: `${product.name} (${SOURCE_INFO[product.source].label}): ${EXTERNAL_STATUS_LABEL[product.status]} → ${EXTERNAL_STATUS_LABEL[status]}`,
          from: product.status,
          to: status,
        },
      },
      requestId,
    );
    return externalProductDto(saved);
  });
}
