/**
 * Consulta del catálogo (búsqueda, filtros, orden y página). Dominio puro: el
 * mismo modelo sirve para leer la URL, armar enlaces y traducirse a la consulta
 * de la API (infrastructure/store-catalog-api.ts), que es quien la aplica.
 */
import { CATALOG_PATH, categoryPath } from "@/shared/config/catalog-paths";

import { LEVELS, MATERIALS, type LevelId, type MaterialSlug, type ProductSummary } from "./product";

export const SORT_OPTIONS = [
  { id: "relevancia", label: "Más relevantes" },
  { id: "mas-vendidos", label: "Más vendidos" },
  { id: "menor-precio", label: "Menor precio" },
  { id: "mayor-precio", label: "Mayor precio" },
  { id: "novedades", label: "Novedades" },
] as const;
export type SortId = (typeof SORT_OPTIONS)[number]["id"];

export const PAGE_SIZE = 9;

export interface CatalogQuery {
  q: string;
  /** Slug de una categoría del panel (las nuevas también); null = todas. */
  category: string | null;
  levels: LevelId[];
  materials: MaterialSlug[];
  priceMin: number | null;
  priceMax: number | null;
  onSale: boolean;
  sort: SortId;
  page: number;
}

export const EMPTY_QUERY: CatalogQuery = {
  q: "",
  category: null,
  levels: [],
  materials: [],
  priceMin: null,
  priceMax: null,
  onSale: false,
  sort: "mas-vendidos",
  page: 1,
};

export interface CatalogPage {
  items: ProductSummary[];
  total: number;
  page: number;
  pageCount: number;
}

type RawParams = Record<string, string | string[] | undefined>;

/** Forma de un slug de categoría de la API (minúsculas, números y guiones; hasta 80). */
const CATEGORY_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const list = (value: string | string[] | undefined): string[] =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];
const first = (value: string | string[] | undefined): string | undefined => list(value)[0];

function pick<T extends string>(values: string[], allowed: readonly string[]): T[] {
  return [...new Set(values.filter((v) => allowed.includes(v)))] as T[];
}

/** Precio desde texto libre ("$ 25.000" → 25000). Vacío o inválido → null. */
export function parsePrice(value: string | undefined): number | null {
  const digits = value?.replace(/\D/g, "") ?? "";
  if (digits === "") return null;
  const amount = Number(digits);
  return Number.isSafeInteger(amount) ? amount : null;
}

/** Orden por defecto: con búsqueda, lo más parecido primero; sin búsqueda, más vendidos. */
export function defaultSort(q: string): SortId {
  return q ? "relevancia" : "mas-vendidos";
}

/** Órdenes que se ofrecen: "Más relevantes" solo tiene sentido con búsqueda. */
export function sortOptions(q: string): (typeof SORT_OPTIONS)[number][] {
  return SORT_OPTIONS.filter((s) => q || s.id !== "relevancia");
}

/**
 * Lee la consulta desde los searchParams de la URL. Ignora valores desconocidos.
 * `categoria` solo llega en las URLs antiguas (`/catalogo?categoria=…`), que
 * redirigen a `/catalogo/<slug>`.
 */
export function parseCatalogQuery(params: RawParams): CatalogQuery {
  const category = first(params.categoria);
  const sort = first(params.orden);
  const page = Number(first(params.pagina));
  let priceMin = parsePrice(first(params.precio_min));
  let priceMax = parsePrice(first(params.precio_max));
  if (priceMin !== null && priceMax !== null && priceMin > priceMax) {
    [priceMin, priceMax] = [priceMax, priceMin];
  }
  const q = (first(params.q) ?? "").trim().slice(0, 100);
  return {
    q,
    category: category && category.length <= 80 && CATEGORY_SLUG.test(category) ? category : null,
    levels: pick<LevelId>(
      list(params.nivel),
      LEVELS.map((l) => l.id),
    ),
    materials: pick<MaterialSlug>(
      list(params.material),
      MATERIALS.map((m) => m.slug),
    ),
    priceMin,
    priceMax,
    onSale: first(params.ofertas) === "1",
    sort: sortOptions(q).some((s) => s.id === sort) ? (sort as SortId) : defaultSort(q),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

/**
 * Slug de categoría que llega en la ruta (`/catalogo/<slug>`), validado como el
 * de la consulta. null si no es un slug válido.
 */
export function parseCategorySlug(raw: string | undefined): string | null {
  if (raw === undefined) return null;
  let slug: string;
  try {
    slug = decodeURIComponent(raw);
  } catch {
    return null;
  }
  return slug.length <= 80 && CATEGORY_SLUG.test(slug) ? slug : null;
}

/** Ruta del catálogo de una consulta: con categoría, `/catalogo/<slug>`. */
export function catalogPath(query: Pick<CatalogQuery, "category">): `/catalogo${string}` {
  return query.category ? categoryPath(query.category) : CATALOG_PATH;
}

/**
 * Arma el query string ("?q=…&nivel=sala-cuna") de una consulta. Omite valores
 * por defecto. La categoría no va aquí: va en la ruta (ver `catalogPath`).
 */
export function toQueryString(query: CatalogQuery): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  query.levels.forEach((v) => params.append("nivel", v));
  query.materials.forEach((v) => params.append("material", v));
  if (query.priceMin !== null) params.set("precio_min", String(query.priceMin));
  if (query.priceMax !== null) params.set("precio_max", String(query.priceMax));
  if (query.onSale) params.set("ofertas", "1");
  if (query.sort !== defaultSort(query.q)) params.set("orden", query.sort);
  if (query.page > 1) params.set("pagina", String(query.page));
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/** Cantidad de filtros activos (sin contar búsqueda, categoría ni orden). */
export function countActiveFilters(query: CatalogQuery): number {
  return (
    query.levels.length +
    query.materials.length +
    (query.priceMin !== null || query.priceMax !== null ? 1 : 0) +
    (query.onSale ? 1 : 0)
  );
}

/** Sugerencias del buscador mientras se escribe (RF-02). */
export interface SearchSuggestions {
  /** Categorías cuyo nombre coincide con lo escrito. */
  categories: { slug: string; name: string }[];
  /** Los productos más relevantes (máximo 5). */
  products: Pick<ProductSummary, "slug" | "name" | "price" | "priceFrom" | "image">[];
  /** Cuántos productos encuentra la búsqueda completa. */
  total: number;
}

export const EMPTY_SUGGESTIONS: SearchSuggestions = { categories: [], products: [], total: 0 };

/** Letras mínimas para pedir sugerencias. */
export const SUGGEST_MIN_LENGTH = 2;
