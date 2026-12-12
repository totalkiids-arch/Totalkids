import { z } from "zod";

import { isCategoryColor } from "@/shared/config/routes";

import {
  PAGE_SIZE,
  type CatalogPage,
  type CatalogQuery,
  type SearchSuggestions,
  type SortId,
} from "../domain/catalog-query";
import {
  CATEGORIES,
  LEVELS,
  MATERIALS,
  type CategorySlug,
  type LevelId,
  type MaterialSlug,
  type ProductImage,
  type ProductSummary,
  type StoreCategory,
} from "../domain/product";
import { discountPercent, type ProductDetail, type ProductMeasure } from "../domain/product-detail";
import { isColorOption, swatchFor } from "../domain/color-swatch";
import { panelImageSrc } from "./admin-catalog-api";
import { CARE, CATEGORY_STORY, productHighlight, STORE_LEAD_TIME } from "../domain/store-content";

/*
 * Traducción entre el catálogo público de la API (LN-05, apps/api/openapi.yaml)
 * y el dominio de la tienda. Puro (sin server-only ni Next.js) para poder
 * probarlo. Un cuerpo inesperado lanza: nunca se inventan precios ni productos.
 */

const nullableInt = z.number().int().nullable();

const ApiImage = z.object({
  url: z.string(),
  alt: z.string(),
  width: nullableInt,
  height: nullableInt,
});

const ApiSummary = z.object({
  slug: z.string(),
  name: z.string(),
  summary: z.string().nullable(),
  category: z.object({ slug: z.string(), name: z.string() }),
  categories: z.array(z.string()),
  ageGroups: z.array(z.string()),
  materials: z.array(z.string()),
  price: nullableInt,
  compareAtPrice: nullableInt,
  priceVaries: z.boolean(),
  featured: z.boolean(),
  availability: z.enum(["en_stock", "a_pedido"]),
  publishedAt: z.string(),
  image: ApiImage.nullable(),
});

export const ApiProductPage = z.object({
  items: z.array(ApiSummary),
  meta: z.object({
    page: z.number().int(),
    total: z.number().int(),
    totalPages: z.number().int(),
  }),
});
export type ApiProductPage = z.infer<typeof ApiProductPage>;

/** GET /categories: categorías activas en el orden del panel. */
export const ApiCategories = z.object({
  items: z.array(z.object({ slug: z.string(), name: z.string(), color: z.string().nullish() })),
});

/** Categorías de la API como las muestra la tienda (un color desconocido queda en null). */
export function toStoreCategories(body: z.infer<typeof ApiCategories>): StoreCategory[] {
  return body.items.map((c) => ({
    slug: c.slug,
    label: c.name,
    color: isCategoryColor(c.color) ? c.color : null,
  }));
}

export const ApiSuggestions = z.object({
  categories: z.array(z.object({ slug: z.string(), name: z.string() })),
  products: z.array(ApiSummary),
  total: z.number().int(),
});

export const ApiProductDetail = ApiSummary.extend({
  description: z.string(),
  dimensions: z.string().nullable(),
  optionName: z.string().nullable(),
  leadTime: z.string().nullable(),
  beeswaxFinish: z.boolean(),
  specs: z.unknown(),
  images: z.array(
    ApiImage.extend({
      maskUrl: z.string().nullable().optional(),
      variantSku: z.string().nullable().optional(),
    }),
  ),
  variants: z
    .array(
      z.object({
        sku: z.string(),
        optionLabel: z.string().nullable(),
        color: z.string().nullable(),
        price: nullableInt,
        compareAtPrice: nullableInt,
        available: z.number().int(),
      }),
    )
    .min(1),
  extras: z.array(
    z.object({
      code: z.string(),
      name: z.string(),
      price: nullableInt,
      personalization: z.object({ label: z.string(), maxLength: z.number().int() }).nullable(),
    }),
  ),
});

// ── Consulta ──────────────────────────────────────────────────────────────────

const API_SORT: Record<SortId, string> = {
  relevancia: "relevance",
  "mas-vendidos": "best_selling",
  "menor-precio": "price_asc",
  "mayor-precio": "price_desc",
  novedades: "newest",
};

/** Query string de GET /products para una consulta de la tienda. */
export function toApiSearch(query: CatalogQuery, page = query.page): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.category) params.set("category", query.category);
  query.levels.forEach((level) => params.append("ageGroup", level));
  query.materials.forEach((material) => params.append("material", material));
  if (query.priceMin !== null) params.set("priceMin", String(query.priceMin));
  if (query.priceMax !== null) params.set("priceMax", String(query.priceMax));
  if (query.onSale) params.set("onSale", "true");
  params.set("sort", API_SORT[query.sort]);
  params.set("page", String(page));
  params.set("pageSize", String(PAGE_SIZE));
  return params.toString();
}

// ── Respuesta ─────────────────────────────────────────────────────────────────

/** Tamaño por defecto de una foto sin medidas registradas (el layout no salta igual). */
const DEFAULT_IMAGE_SIZE = 1000;

/**
 * Las fotos subidas desde el panel llegan como `${API_URL}/uploads/…`: la tienda
 * las pide a `/uploads/…` de Next (rewrite en next.config.ts), así el navegador no
 * habla con la API y next/image las optimiza como locales. Otras URLs quedan igual.
 */
function toImage(image: z.infer<typeof ApiImage>, apiUrl: string): ProductImage {
  return {
    src: panelImageSrc(image.url, apiUrl),
    alt: image.alt,
    width: image.width ?? DEFAULT_IMAGE_SIZE,
    height: image.height ?? DEFAULT_IMAGE_SIZE,
  };
}

const known = <T extends string>(values: readonly string[], allowed: readonly T[]): T[] =>
  values.filter((v): v is T => (allowed as readonly string[]).includes(v));

const CATEGORY_SLUGS = CATEGORIES.map((c) => c.slug);
const LEVEL_IDS = LEVELS.map((l) => l.id);
const MATERIAL_SLUGS = MATERIALS.map((m) => m.slug);

/** `apiUrl` (API_URL del servidor) vuelve locales las fotos subidas; vacío las deja igual. */
export function toSummary(item: z.infer<typeof ApiSummary>, apiUrl = ""): ProductSummary {
  const percent = discountPercent(item.price, item.compareAtPrice);
  const categories = known<CategorySlug>(item.categories, CATEGORY_SLUGS);
  const badge =
    percent !== null
      ? { label: `-${percent}%`, tone: "sale" as const }
      : categories.includes("montessori-pikler")
        ? { label: "Montessori", tone: "line" as const }
        : null;
  return {
    slug: item.slug,
    name: item.name,
    category: item.category.name,
    categories,
    levels: known<LevelId>(item.ageGroups, LEVEL_IDS),
    summary: item.summary ?? "",
    price: item.price,
    priceFrom: item.priceVaries,
    compareAtPrice: percent !== null ? item.compareAtPrice : null,
    badge,
    materials: known<MaterialSlug>(item.materials, MATERIAL_SLUGS),
    // El orden por "más vendidos" lo resuelve la API; aquí no se usa.
    popularity: 0,
    publishedAt: item.publishedAt,
    featured: item.featured,
    inStock: item.availability === "en_stock",
    image: item.image ? toImage(item.image, apiUrl) : null,
  };
}

export function toSuggestions(
  body: z.infer<typeof ApiSuggestions>,
  apiUrl = "",
): SearchSuggestions {
  return {
    categories: body.categories,
    products: body.products.map((item) => {
      const { slug, name, price, priceFrom, image } = toSummary(item, apiUrl);
      return { slug, name, price, priceFrom, image };
    }),
    total: body.total,
  };
}

export function toCatalogPage(body: ApiProductPage, apiUrl = ""): CatalogPage {
  return {
    items: body.items.map((item) => toSummary(item, apiUrl)),
    total: body.meta.total,
    page: body.meta.page,
    pageCount: Math.max(1, body.meta.totalPages),
  };
}

/** "Alto: 50 cm · Ancho: 1,0 m" → filas de la tabla de medidas. */
export function parseDimensions(text: string | null): ProductMeasure[] {
  if (!text) return [];
  return text
    .split(" · ")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const colon = part.indexOf(":");
      return colon > 0
        ? { label: part.slice(0, colon).trim(), value: part.slice(colon + 1).trim() }
        : { label: "Medidas", value: part };
    });
}

const Specs = z.array(z.object({ label: z.string(), value: z.string() }));

/** Párrafos de la descripción (la semilla los une con una línea en blanco). */
export function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function toDetail(body: z.infer<typeof ApiProductDetail>, apiUrl = ""): ProductDetail {
  const summary = toSummary(body, apiUrl);
  const description = splitParagraphs(body.description);
  const specs = Specs.safeParse(body.specs).data ?? [];
  const primary = CATEGORY_SLUGS.find((slug) => slug === body.category.slug);
  const story = primary ? CATEGORY_STORY[primary] : null;
  const images = body.images.map((image) => ({
    ...toImage(image, apiUrl),
    maskSrc: image.maskUrl ? panelImageSrc(image.maskUrl, apiUrl) : null,
    variantSku: image.variantSku ?? null,
  }));
  const colorOption = isColorOption(body.optionName);
  return {
    ...summary,
    image: images[0] ?? summary.image,
    images,
    description,
    specs,
    dimensions: parseDimensions(body.dimensions),
    care: CARE,
    learning: story?.learning ?? [],
    mascotQuote: story?.quote ?? null,
    optionName: body.variants.length > 1 ? body.optionName : null,
    beeswaxFinish: body.beeswaxFinish,
    variants: body.variants.map((v) => ({
      sku: v.sku,
      option: body.variants.length > 1 ? (v.optionLabel ?? v.sku) : null,
      price: v.price,
      compareAtPrice: discountPercent(v.price, v.compareAtPrice) !== null ? v.compareAtPrice : null,
      available: v.available,
      // Con la opción "Color" vale su nombre; si no, solo el color cargado en la variante.
      swatch: swatchFor(v.color ?? (colorOption ? v.optionLabel : null)),
    })),
    extras: body.extras.map((e) => ({
      id: e.code,
      label: e.name,
      price: e.price,
      personalization: e.personalization
        ? {
            label: e.personalization.label,
            hint: `Máximo ${e.personalization.maxLength} caracteres`,
            maxLength: e.personalization.maxLength,
          }
        : null,
    })),
    leadTime: body.leadTime ?? STORE_LEAD_TIME,
    /** Garantía legal de la Ley 19.496 (ver /politicas#garantia). */
    warrantyMonths: 6,
    highlight: productHighlight([...description, ...specs.map((s) => s.value)].join(" ")),
  };
}

/**
 * "Completa su pieza": de otras categorías, primero los que comparten nivel y
 * en el orden de más vendidos de la lista; uno por categoría.
 */
export function pickRelated(
  all: readonly ProductSummary[],
  slug: string,
  limit: number,
): ProductSummary[] {
  const product = all.find((p) => p.slug === slug);
  if (!product) return [];
  const primary = product.categories[0];
  const sharesLevel = (p: ProductSummary) => p.levels.some((l) => product.levels.includes(l));
  const picked: ProductSummary[] = [];
  const used = new Set<string>();
  const candidates = all
    .filter((p) => p.slug !== slug && p.categories[0] !== primary)
    .map((p, index) => ({ p, index }))
    .sort((a, b) => Number(sharesLevel(b.p)) - Number(sharesLevel(a.p)) || a.index - b.index);
  for (const { p } of candidates) {
    const category = p.categories[0] ?? p.category;
    if (used.has(category)) continue;
    used.add(category);
    picked.push(p);
    if (picked.length === limit) break;
  }
  return picked;
}
