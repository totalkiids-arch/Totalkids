/**
 * Catálogo externo en el panel (sitios de Línea JUNJI y de hogar): muebles de otros fabricantes como
 * referencia interna (nada se muestra en la tienda). Dominio puro: tipos,
 * textos y los filtros de la URL. La API filtra, pagina y aplica las reglas.
 */

export const EXTERNAL_SOURCES = [
  "montessori_kids",
  "clic_innova",
  "mobiland",
  "bracace",
  "monchy",
  "crella",
  "moos",
  "kids_space",
] as const;
export type ExternalSource = (typeof EXTERNAL_SOURCES)[number];

export const EXTERNAL_STATUSES = ["new", "reviewed", "imported", "discarded", "gone"] as const;
export type ExternalStatus = (typeof EXTERNAL_STATUSES)[number];

export const SYNC_STATUSES = ["ok", "error", "blocked"] as const;
export type SyncStatus = (typeof SYNC_STATUSES)[number];

export const STATUS_LABEL: Record<ExternalStatus, string> = {
  new: "Nuevo",
  reviewed: "Revisado",
  imported: "En tu catálogo",
  discarded: "Descartado",
  gone: "Ya no está en el sitio",
};

export interface ExternalProduct {
  id: string;
  source: ExternalSource;
  sourceLabel: string;
  url: string;
  name: string;
  originCategory: string | null;
  sku: string | null;
  /** CLP; null = a cotizar. */
  price: number | null;
  previousPrice: number | null;
  priceDropped: boolean;
  priceNote: string | null;
  dimensions: string | null;
  imageUrl: string | null;
  /** Todas las fotos del sitio de origen (solo enlazadas). */
  imageUrls: string[];
  /** Descripción del sitio de origen, con párrafos. Solo referencia: no va a la tienda. */
  description: string | null;
  /** Atributos u opciones del sitio («Color» → «Blanco, Natural»). */
  details: { label: string; value: string }[];
  status: ExternalStatus;
  lastSeenAt: string;
  priceChangedAt: string | null;
  importedProductId: string | null;
}

export interface SourceSummary {
  source: ExternalSource;
  label: string;
  domain: string;
  lastRun: {
    status: SyncStatus;
    statusLabel: string;
    finishedAt: string;
    found: number;
    created: number;
    gone: number;
    error: string | null;
  } | null;
  /** Revisión pedida con «Revisar ahora» que aún no termina. */
  pending: { status: "queued" | "running"; requestedAt: string } | null;
  /** Desde cuándo se puede pedir otra revisión; null si ya se puede. */
  availableAt: string | null;
}

export interface ExternalPage {
  rows: ExternalProduct[];
  counts: Record<ExternalStatus, number>;
  sources: SourceSummary[];
  total: number;
  page: number;
  pageCount: number;
}

/** Lo que se puede hacer con un mueble desde el panel (además de pasarlo a tu catálogo). */
export type StatusAction = "reviewed" | "discarded" | "new";

/** «Revisar ahora»: false si el sitio ya está en cola o se revisó hace poco. */
export type SyncRequestResult = { ok: true; queued: number } | { ok: false };

export type DraftResult =
  { ok: true; productId: string } | { ok: false; reason: "imported" | "no-category" | "not-found" };

// ── Filtros de la URL ────────────────────────────────────────────────────────

/** `?estado=` en la URL, en español. «pendientes» = nuevos y revisados. */
export const STATUS_FILTERS = {
  nuevos: "new",
  revisados: "reviewed",
  "en-catalogo": "imported",
  descartados: "discarded",
  retirados: "gone",
} as const satisfies Record<string, ExternalStatus>;
export type StatusFilter = keyof typeof STATUS_FILTERS;

export const PAGE_SIZE = 20;
export const QUERY_MAX = 80;

export interface ExternalQuery {
  source: ExternalSource | null;
  filter: StatusFilter | null;
  q: string;
  page: number;
}

type Params = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value)?.trim() ?? "";

export function parseExternalQuery(params: Params): ExternalQuery {
  const source = first(params.empresa);
  const filter = first(params.estado);
  const page = Number(first(params.pagina));
  return {
    source: (EXTERNAL_SOURCES as readonly string[]).includes(source)
      ? (source as ExternalSource)
      : null,
    filter: Object.hasOwn(STATUS_FILTERS, filter) ? (filter as StatusFilter) : null,
    q: first(params.q).replace(/\s+/g, " ").slice(0, QUERY_MAX),
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** "?empresa=…&estado=…&q=…&pagina=2" (con `extra` al final); "" si no hay nada. */
export function toExternalSearch(
  query: Partial<ExternalQuery>,
  extra: Record<string, string> = {},
): string {
  const params = new URLSearchParams();
  if (query.source) params.set("empresa", query.source);
  if (query.filter) params.set("estado", query.filter);
  if (query.q) params.set("q", query.q);
  if (query.page && query.page > 1) params.set("pagina", String(query.page));
  for (const [key, value] of Object.entries(extra)) params.set(key, value);
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** Parámetros de GET /admin/external-products. */
export function toApiSearch(query: ExternalQuery, pageSize = PAGE_SIZE): string {
  const params = new URLSearchParams();
  if (query.source) params.set("source", query.source);
  if (query.filter) params.set("status", STATUS_FILTERS[query.filter]);
  if (query.q) params.set("q", query.q);
  params.set("page", String(query.page));
  params.set("pageSize", String(pageSize));
  return params.toString();
}

/** Acciones de estado que tienen sentido según el estado actual. */
export function statusActions(status: ExternalStatus): StatusAction[] {
  switch (status) {
    case "new":
      return ["reviewed", "discarded"];
    case "reviewed":
      return ["discarded", "new"];
    case "discarded":
      return ["new"];
    case "gone":
      return ["discarded"];
    case "imported":
      return [];
  }
}

export const ACTION_LABEL: Record<StatusAction, string> = {
  reviewed: "Marcar revisado",
  discarded: "Descartar",
  new: "Volver a nuevo",
};

/** Se puede pasar a tu catálogo todo lo que no se pasó ya. */
export const canDraft = (status: ExternalStatus) => status !== "imported";
