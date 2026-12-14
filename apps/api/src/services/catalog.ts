import { Prisma } from "../generated/prisma/client.js";
import { pageMeta, pageWindow, type PageMeta, type Pagination } from "../lib/pagination.js";
import type { PrismaClient } from "../lib/prisma.js";
import {
  containsPattern,
  FUZZY_MIN_LENGTH,
  FUZZY_THRESHOLD,
  normalizeSearch,
  searchTerms,
} from "./catalog-search.js";

/**
 * Catálogo público (LN-05, RF-01 a RF-03). Solo muestra productos activos y ya
 * publicados, de categorías activas y con al menos una variante activa.
 *
 * - Precio del producto: el menor entre sus variantes activas con precio.
 * - Disponibilidad (UI-11): `en_stock` si alguna variante tiene unidades
 *   (físico − reservado > 0); si no, `a_pedido` (se fabrica y se compra como reserva).
 * - Más vendidos: unidades de pedidos con pago confirmado (confirmado en adelante).
 * - Búsqueda inteligente, por palabras (RF-02): cada una debe aparecer en el
 *   nombre, el resumen, la descripción, la categoría principal o una adicional
 *   activa, sin tildes, en singular o plural o como sinónimo (catalog-search.ts);
 *   o parecerse al nombre o la categoría, para tolerar errores de tipeo.
 * - Color (RF-01): alguna variante activa tiene ese color, sin tildes ni mayúsculas.
 */

/** `relevance` ordena por parecido con la búsqueda; sin búsqueda equivale a `best_selling`. */
export const SORTS = ["relevance", "best_selling", "price_asc", "price_desc", "newest"] as const;
export type CatalogSort = (typeof SORTS)[number];

export const AVAILABILITY = ["en_stock", "a_pedido"] as const;
export type Availability = (typeof AVAILABILITY)[number];

export interface CatalogFilters extends Pagination {
  q?: string | undefined;
  category?: string | undefined;
  ageGroups?: string[] | undefined;
  materials?: string[] | undefined;
  colors?: string[] | undefined;
  priceMin?: number | undefined;
  priceMax?: number | undefined;
  onSale?: boolean | undefined;
  featured?: boolean | undefined;
  availability?: Availability | undefined;
  sort: CatalogSort;
}

export interface ImageDto {
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
}

/** Foto de la ficha: su variante y la máscara para pintar el color elegido. */
export interface DetailImageDto extends ImageDto {
  variantSku: string | null;
  maskUrl: string | null;
}

export interface ProductSummaryDto {
  slug: string;
  name: string;
  summary: string | null;
  category: { slug: string; name: string };
  /** Slugs de la categoría principal y de las adicionales activas (p. ej. "junji"). */
  categories: string[];
  ageGroups: string[];
  materials: string[];
  /** Colores de las variantes activas, sin repetir y en su orden. */
  colors: string[];
  /** Menor precio entre las variantes; null mientras no esté definido. */
  price: number | null;
  /** Precio anterior de la variante más barata, si está en oferta. */
  compareAtPrice: number | null;
  /** Las variantes tienen precios distintos: `price` es el "desde" (p. ej. blanco más barato que otro color). */
  priceVaries: boolean;
  onSale: boolean;
  featured: boolean;
  availability: Availability;
  publishedAt: string;
  image: ImageDto | null;
}

export interface VariantDto {
  sku: string;
  optionLabel: string | null;
  color: string | null;
  size: string | null;
  price: number | null;
  compareAtPrice: number | null;
  /** Unidades disponibles = físico − reservado (RN-03). 0 = a pedido. */
  available: number;
  availability: Availability;
}

export interface ExtraDto {
  code: string;
  name: string;
  /** null = precio por confirmar (no suma al total). */
  price: number | null;
  personalization: { label: string; maxLength: number } | null;
}

export interface ProductDetailDto extends ProductSummaryDto {
  description: string;
  dimensions: string | null;
  /** Qué se elige entre variantes ("Tamaño", "Color"); null con una sola variante. */
  optionName: string | null;
  /** Plazo de fabricación a pedido; null = plazo general de la tienda. */
  leadTime: string | null;
  /** Sellado con cera de abeja: la ficha muestra el sello y explica cómo protege. */
  beeswaxFinish: boolean;
  specs: unknown;
  images: DetailImageDto[];
  variants: VariantDto[];
  extras: ExtraDto[];
}

export interface CategoryDto {
  slug: string;
  name: string;
  description: string | null;
  /** Color de la píldora del encabezado; null = la tienda elige uno libre. */
  color: string | null;
  /** Productos visibles en la tienda. */
  productCount: number;
}

type Db = Pick<PrismaClient, "$queryRaw" | "product" | "category">;

/** Estados de pedido con el pago confirmado: cuentan para "más vendidos". */
const SOLD_STATUSES = Prisma.sql`('confirmed', 'preparing', 'shipped', 'delivered')`;

/** Palabras de la búsqueda (máximo 8), sin vacíos. */
export function searchWords(q: string | undefined): string[] {
  return (q ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 8);
}

/** Términos de la palabra para LIKE ANY: raíz y sinónimos, ya sin tildes. */
function termPatterns(word: string): string[] {
  return searchTerms(word).map(containsPattern);
}

/** La palabra aparece en el producto (o como sinónimo), o se parece a su nombre o categoría. */
function wordMatches(word: string): Prisma.Sql {
  const patterns = termPatterns(word);
  const plain = normalizeSearch(word);
  const fuzzy =
    plain.length >= FUZZY_MIN_LENGTH
      ? Prisma.sql` OR word_similarity(${plain}, st."title") >= ${FUZZY_THRESHOLD}`
      : Prisma.empty;
  return Prisma.sql`(st."all" LIKE ANY (${patterns}::text[])${fuzzy})`;
}

/**
 * Puntaje de relevancia: por palabra, 3 si está en el nombre, 2 si está en la
 * categoría, 1 si está en el resto; más cuánto se parece al nombre (0 a 1).
 */
function relevance(words: string[]): Prisma.Sql {
  if (!words.length) return Prisma.sql`0`;
  const parts = words.map((word) => {
    const patterns = termPatterns(word);
    return Prisma.sql`(CASE
        WHEN st."name" LIKE ANY (${patterns}::text[]) THEN 3
        WHEN st."categories" LIKE ANY (${patterns}::text[]) THEN 2
        WHEN st."all" LIKE ANY (${patterns}::text[]) THEN 1
        ELSE 0 END + word_similarity(${normalizeSearch(word)}, st."title"))`;
  });
  return Prisma.join(parts, " + ");
}

/** FROM + WHERE compartido por la página y el conteo. Todo va parametrizado (RNF-04). */
function fromWhere(filters: CatalogFilters): Prisma.Sql {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`p."status" = 'active'`,
    Prisma.sql`p."published_at" <= now()`,
    Prisma.sql`c."active"`,
  ];
  if (filters.category) {
    // La categoría principal, o una adicional activa (p. ej. "Línea JUNJI").
    conditions.push(Prisma.sql`(c."slug" = ${filters.category} OR EXISTS (
        SELECT 1 FROM "product_categories" pc
        JOIN "categories" ac ON ac."id" = pc."category_id"
        WHERE pc."product_id" = p."id" AND ac."slug" = ${filters.category} AND ac."active"
      ))`);
  }
  if (filters.ageGroups?.length) {
    conditions.push(Prisma.sql`p."age_groups" && ${filters.ageGroups}::text[]`);
  }
  if (filters.materials?.length) {
    conditions.push(Prisma.sql`p."materials" && ${filters.materials}::text[]`);
  }
  if (filters.colors?.length) {
    conditions.push(Prisma.sql`EXISTS (
        SELECT 1 FROM "product_variants" cv
        WHERE cv."product_id" = p."id" AND cv."active"
          AND tk_search_normalize(cv."color") IN (
            SELECT tk_search_normalize(x) FROM unnest(${filters.colors}::text[]) AS x
          )
      )`);
  }
  if (filters.priceMin !== undefined) {
    conditions.push(Prisma.sql`vs."min_price" >= ${filters.priceMin}`);
  }
  if (filters.priceMax !== undefined) {
    conditions.push(Prisma.sql`vs."min_price" <= ${filters.priceMax}`);
  }
  if (filters.onSale) conditions.push(Prisma.sql`vs."on_sale"`);
  if (filters.featured) conditions.push(Prisma.sql`p."featured"`);
  if (filters.availability) {
    conditions.push(Prisma.sql`vs."in_stock" = ${filters.availability === "en_stock"}`);
  }
  const words = searchWords(filters.q);
  for (const word of words) conditions.push(wordMatches(word));
  // Textos del producto para buscar, solo si hay búsqueda: nombre y categorías
  // (también para tolerar errores de tipeo) y todo junto.
  const searchText = words.length
    ? Prisma.sql`LEFT JOIN LATERAL (
        SELECT string_agg(x."name", ' ') AS "names"
        FROM "product_categories" pc
        JOIN "categories" x ON x."id" = pc."category_id"
        WHERE pc."product_id" = p."id" AND x."active"
      ) ac ON true
      CROSS JOIN LATERAL (
        SELECT tk_search_fold(p."name") AS "name",
               tk_search_normalize(c."name" || ' ' || coalesce(ac."names", '') || ' ' || p."name")
                 AS "title",
               tk_search_fold(c."name" || ' ' || coalesce(ac."names", '')) AS "categories",
               tk_search_fold(
                 p."name" || ' ' || coalesce(p."summary", '') || ' ' || p."description" || ' ' ||
                 c."name" || ' ' || coalesce(ac."names", '')
               ) AS "all"
      ) st`
    : Prisma.empty;

  return Prisma.sql`
    FROM "products" p
    JOIN "categories" c ON c."id" = p."category_id"
    ${searchText}
    JOIN (
      SELECT "product_id",
             min("price") AS "min_price",
             bool_or("compare_at_price" IS NOT NULL) AS "on_sale",
             bool_or("stock_physical" - "stock_reserved" > 0) AS "in_stock"
      FROM "product_variants"
      WHERE "active"
      GROUP BY "product_id"
    ) vs ON vs."product_id" = p."id"
    LEFT JOIN (
      SELECT v."product_id", sum(oi."quantity") AS "sold"
      FROM "order_items" oi
      JOIN "orders" o ON o."id" = oi."order_id"
      JOIN "product_variants" v ON v."id" = oi."variant_id"
      WHERE o."status" IN ${SOLD_STATUSES}
      GROUP BY v."product_id"
    ) s ON s."product_id" = p."id"
    WHERE ${Prisma.join(conditions, " AND ")}`;
}

const ORDER_BY: Record<Exclude<CatalogSort, "relevance">, Prisma.Sql> = {
  best_selling: Prisma.sql`coalesce(s."sold", 0) DESC, p."featured" DESC, p."published_at" DESC`,
  price_asc: Prisma.sql`vs."min_price" ASC NULLS LAST`,
  price_desc: Prisma.sql`vs."min_price" DESC NULLS LAST`,
  newest: Prisma.sql`p."published_at" DESC`,
};

export const summaryInclude = {
  category: true,
  additionalCategories: {
    where: { category: { active: true } },
    include: { category: { select: { slug: true } } },
  },
  images: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], take: 1 },
  variants: { where: { active: true }, orderBy: [{ sortOrder: "asc" }, { sku: "asc" }] },
} satisfies Prisma.ProductInclude;

export type SummaryRow = Prisma.ProductGetPayload<{ include: typeof summaryInclude }>;

const available = (v: { stockPhysical: number; stockReserved: number }) =>
  Math.max(0, v.stockPhysical - v.stockReserved);

function toImage(image: {
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
}): ImageDto {
  return { url: image.url, alt: image.alt, width: image.width, height: image.height };
}

export function toSummary(product: SummaryRow): ProductSummaryDto {
  const priced = product.variants
    .filter((v) => v.price !== null)
    .sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
  const cheapest = priced[0];
  const first = product.images[0];
  return {
    slug: product.slug,
    name: product.name,
    summary: product.summary,
    category: { slug: product.category.slug, name: product.category.name },
    categories: [
      product.category.slug,
      ...product.additionalCategories
        .map((link) => link.category.slug)
        .filter((slug) => slug !== product.category.slug),
    ],
    ageGroups: product.ageGroups,
    materials: product.materials,
    colors: [
      ...new Set(product.variants.flatMap((v) => (v.color?.trim() ? [v.color.trim()] : []))),
    ],
    price: cheapest?.price ?? null,
    compareAtPrice: cheapest?.compareAtPrice ?? null,
    priceVaries: new Set(priced.map((v) => v.price)).size > 1,
    onSale: product.variants.some((v) => v.compareAtPrice !== null),
    featured: product.featured,
    availability: product.variants.some((v) => available(v) > 0) ? "en_stock" : "a_pedido",
    publishedAt: (product.publishedAt ?? product.createdAt).toISOString(),
    image: first ? toImage(first) : null,
  };
}

export interface SuggestionsDto {
  /** Categorías activas cuyo nombre coincide con alguna palabra. */
  categories: { slug: string; name: string }[];
  /** Los productos más relevantes. */
  products: ProductSummaryDto[];
  /** Total de productos que encuentra la búsqueda completa. */
  total: number;
}

const SUGGESTED_PRODUCTS = 5;
const SUGGESTED_CATEGORIES = 3;

/** Sugerencias mientras se escribe en el buscador: categorías y productos más relevantes. */
export async function suggest(db: Db, q: string): Promise<SuggestionsDto> {
  const words = searchWords(q);
  if (!words.length) return { categories: [], products: [], total: 0 };
  const categoryMatch = words.map((word) => {
    const plain = normalizeSearch(word);
    const fuzzy =
      plain.length >= FUZZY_MIN_LENGTH
        ? Prisma.sql` OR word_similarity(${plain}, tk_search_normalize("name")) >= ${FUZZY_THRESHOLD}`
        : Prisma.empty;
    return Prisma.sql`(tk_search_fold("name") LIKE ANY (${termPatterns(word)}::text[])${fuzzy})`;
  });
  const [categories, page] = await Promise.all([
    db.$queryRaw<{ slug: string; name: string }[]>`
      SELECT "slug", "name" FROM "categories"
      WHERE "active" AND (${Prisma.join(categoryMatch, " OR ")})
      ORDER BY "sort_order", "name"
      LIMIT ${SUGGESTED_CATEGORIES}`,
    listProducts(db, { q, sort: "relevance", page: 1, pageSize: SUGGESTED_PRODUCTS }),
  ]);
  return { categories, products: page.items, total: page.meta.total };
}

/** Relevancia: más parecido primero y, a igual parecido, los más vendidos. */
function orderBy(filters: CatalogFilters): Prisma.Sql {
  if (filters.sort !== "relevance") return ORDER_BY[filters.sort];
  const words = searchWords(filters.q);
  if (!words.length) return ORDER_BY.best_selling;
  return Prisma.sql`${relevance(words)} DESC, ${ORDER_BY.best_selling}`;
}

/** Página del catálogo con búsqueda, filtros y orden. */
export async function listProducts(
  db: Db,
  filters: CatalogFilters,
): Promise<{ items: ProductSummaryDto[]; meta: PageMeta }> {
  const where = fromWhere(filters);
  const { skip, take } = pageWindow(filters);

  const [countRows, idRows] = await Promise.all([
    db.$queryRaw<{ total: bigint }[]>`SELECT count(*) AS "total" ${where}`,
    db.$queryRaw<{ id: string }[]>`
      SELECT p."id" ${where}
      ORDER BY ${orderBy(filters)}, p."id"
      LIMIT ${take} OFFSET ${skip}`,
  ]);
  const total = Number(countRows[0]?.total ?? 0);
  const ids = idRows.map((row) => row.id);

  const products = ids.length
    ? await db.product.findMany({ where: { id: { in: ids } }, include: summaryInclude })
    : [];
  const byId = new Map(products.map((p) => [p.id, p]));
  const items = ids.flatMap((id) => {
    const product = byId.get(id);
    return product ? [toSummary(product)] : [];
  });

  return { items, meta: pageMeta(total, filters) };
}

/** Condición de producto visible en la tienda, para las consultas con Prisma. */
export function visibleProduct(now = new Date()): Prisma.ProductWhereInput {
  return {
    status: "active",
    publishedAt: { lte: now },
    category: { active: true },
    variants: { some: { active: true } },
  };
}

/** Ficha de producto, o null si no existe o no está visible. */
export async function getProduct(db: Db, slug: string): Promise<ProductDetailDto | null> {
  const product = await db.product.findFirst({
    where: { slug, ...visibleProduct() },
    include: {
      category: true,
      additionalCategories: summaryInclude.additionalCategories,
      images: {
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        include: { variant: { select: { sku: true } } },
      },
      variants: { where: { active: true }, orderBy: [{ sortOrder: "asc" }, { sku: "asc" }] },
      extras: {
        where: { extra: { available: true } },
        orderBy: { sortOrder: "asc" },
        include: { extra: true },
      },
    },
  });
  if (!product) return null;

  return {
    ...toSummary({ ...product, images: product.images.slice(0, 1) }),
    description: product.description,
    dimensions: product.dimensions,
    optionName: product.optionName,
    leadTime: product.leadTime,
    beeswaxFinish: product.beeswaxFinish,
    specs: product.specs,
    images: product.images.map((image) => ({
      ...toImage(image),
      variantSku: image.variant?.sku ?? null,
      maskUrl: image.maskUrl,
    })),
    variants: product.variants.map((v) => ({
      sku: v.sku,
      optionLabel: v.optionLabel,
      color: v.color,
      size: v.size,
      price: v.price,
      compareAtPrice: v.compareAtPrice,
      available: available(v),
      availability: available(v) > 0 ? "en_stock" : "a_pedido",
    })),
    // Precio y largo del texto propios del producto; si no tiene, los del extra.
    extras: product.extras.map(({ extra, price, textMaxLength }) => ({
      code: extra.code,
      name: extra.name,
      price: price ?? extra.price,
      personalization: extra.requiresText
        ? {
            label: extra.textLabel ?? "Texto",
            maxLength: textMaxLength ?? extra.textMaxLength ?? 40,
          }
        : null,
    })),
  };
}

/** Categorías activas con la cantidad de productos visibles, en el orden del panel. */
export async function listCategories(db: Db): Promise<CategoryDto[]> {
  const categories = await db.category.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  // Cuenta cada producto una vez, sea su categoría principal o una adicional.
  const counts = await Promise.all(
    categories.map((c) =>
      db.product.count({
        where: {
          ...visibleProduct(),
          OR: [{ categoryId: c.id }, { additionalCategories: { some: { categoryId: c.id } } }],
        },
      }),
    ),
  );
  return categories.map((c, i) => ({
    slug: c.slug,
    name: c.name,
    description: c.description,
    color: c.color,
    productCount: counts[i] ?? 0,
  }));
}
