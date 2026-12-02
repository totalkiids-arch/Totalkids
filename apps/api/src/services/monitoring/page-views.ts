import { z } from "zod";

import type { Prisma } from "../../generated/prisma/client.js";
import { errors } from "../../lib/errors.js";
import type { PrismaClient } from "../../lib/prisma.js";
import { isCalendarDate } from "../admin-orders/schemas.js";
import { salesByProduct, type ProductSales } from "../admin-reports/sales.js";
import { chileDate, dateOnly } from "../cart/chile-date.js";

/**
 * Monitoreo del panel: vistas de la tienda por día de Chile. Solo se guardan
 * conteos por día y página: ni IP, ni cookies, ni datos del visitante. Las
 * páginas se normalizan para no guardar datos personales (el número de un
 * pedido) ni rutas inventadas.
 *
 * - Vista de página: cada página de la tienda que se muestra.
 * - Visita: la primera página de cada pestaña del navegador (la marca el
 *   navegador en sessionStorage, sin cookies ni datos del visitante). Se suma
 *   en la fila de la página por la que se entró.
 */

/** Primer tramo de las rutas públicas de la tienda que se cuentan. */
const STORE_SECTIONS = new Set([
  "catalogo",
  "producto",
  "carrito",
  "checkout",
  "servicios",
  "suscripcion",
  "politicas",
  "seguimiento",
]);

/** Subpáginas que se cuentan por separado; el resto se cuenta en su sección. */
const KNOWN_SUBPAGES = new Set([
  "/checkout/pago",
  "/checkout/resultado",
  "/servicios/solicitar",
  "/suscripcion/baja",
]);

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PATH_MAX = 200;

export interface StorePage {
  path: string;
  /** Slug de producto a validar contra el catálogo (si no existe: «/producto»). */
  productSlug: string | null;
  /** Slug de categoría a validar (si no existe: «/catalogo»). */
  categorySlug: string | null;
}

/**
 * Página de la tienda que se cuenta, o null si no es de la tienda. Un producto
 * se cuenta por su slug; el catálogo filtrado por `?categoria=` como
 * «/categoria/<slug>» (el resto de la consulta se descarta); el seguimiento de
 * un pedido, sin su número.
 */
export function normalizeStorePath(raw: string): StorePage | null {
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.length > PATH_MAX) return null;
  const [beforeHash = ""] = raw.split("#");
  const [pathPart = "", query = ""] = beforeHash.split("?");
  const clean = pathPart.toLowerCase().replace(/\/+$/, "");
  const page = (
    path: string,
    productSlug: string | null = null,
    categorySlug: string | null = null,
  ) => ({ path, productSlug, categorySlug });
  if (clean === "") return page("/");
  const segments = clean.slice(1).split("/");
  const [section = "", second] = segments;
  if (!STORE_SECTIONS.has(section)) return null;
  if (section === "producto" && segments.length === 2 && second && SLUG.test(second)) {
    return page(`/producto/${second}`, second);
  }
  if (clean === "/catalogo") {
    const category = new URLSearchParams(query).get("categoria")?.trim().toLowerCase() ?? "";
    if (category.length <= 80 && SLUG.test(category)) {
      return page(`/categoria/${category}`, null, category);
    }
  }
  const sub = segments.length === 2 ? `/${section}/${second ?? ""}` : null;
  return page(sub && KNOWN_SUBPAGES.has(sub) ? sub : `/${section}`);
}

/**
 * Suma una vista de la página hoy (día de Chile) y, si `visit`, una visita que
 * entró por ella. false si no se cuenta.
 */
export async function recordPageView(
  db: Pick<PrismaClient, "$executeRaw" | "product" | "category">,
  rawPath: string,
  now = new Date(),
  visit = false,
): Promise<boolean> {
  const target = normalizeStorePath(rawPath);
  if (!target) return false;
  let { path } = target;
  if (target.productSlug) {
    // Un slug que no existe se cuenta como «/producto», sin crear filas inventadas.
    const product = await db.product.findUnique({
      where: { slug: target.productSlug },
      select: { id: true },
    });
    if (!product) path = "/producto";
  }
  if (target.categorySlug) {
    // Igual con las categorías: una que no existe cuenta como el catálogo.
    const category = await db.category.findUnique({
      where: { slug: target.categorySlug },
      select: { id: true },
    });
    if (!category) path = "/catalogo";
  }
  const visits = visit ? 1 : 0;
  await db.$executeRaw`
    INSERT INTO "page_views_daily" ("day", "path", "views", "visits", "updated_at")
    VALUES (${chileDate(now)}::date, ${path}, 1, ${visits}, now())
    ON CONFLICT ("day", "path")
    DO UPDATE SET "views" = "page_views_daily"."views" + 1,
                  "visits" = "page_views_daily"."visits" + EXCLUDED."visits",
                  "updated_at" = now()`;
  return true;
}

// ── Reporte del panel ────────────────────────────────────────────────────────

export const DEFAULT_DAYS = 30;
export const MAX_DAYS = 366;
const TOP_PAGES = 10;
const TOP_CATEGORIES = 10;
const TOP_PRODUCTS = 10;

export const MONITORING_MESSAGES = {
  invalid: "Elige fechas válidas para el período.",
  order: "La fecha inicial debe ser anterior o igual a la final.",
  tooLong: "Elige un período de hasta un año.",
} as const;

/** `?from=&to=` en días de Chile. Sin fechas: los últimos 30 días hasta hoy. */
export const monitoringQuery = z.object({
  from: z.string().trim().max(20).optional(),
  to: z.string().trim().max(20).optional(),
});

const DAY_MS = 86_400_000;
const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

export function resolveMonitoringPeriod(
  query: z.output<typeof monitoringQuery>,
  now = new Date(),
): { from: string; to: string } {
  const today = chileDate(now);
  const to = query.to || today;
  const from = query.from || addDays(to, -(DEFAULT_DAYS - 1));
  const fail = (path: "from" | "to", message: string) =>
    errors.validation("Los datos enviados no son válidos", {
      issues: [{ location: "query", path, message }],
    });
  if (!isCalendarDate(from)) throw fail("from", MONITORING_MESSAGES.invalid);
  if (!isCalendarDate(to)) throw fail("to", MONITORING_MESSAGES.invalid);
  if (from > to) throw fail("to", MONITORING_MESSAGES.order);
  if (daysBetween(from, to) >= MAX_DAYS) throw fail("to", MONITORING_MESSAGES.tooLong);
  return { from, to };
}

export interface PageViewsReport {
  from: string;
  to: string;
  /** Hoy en Chile. */
  today: string;
  total: number;
  /** Promedio por día del período, con un decimal. */
  dailyAverage: number;
  /** Vistas de hoy (aunque hoy no esté en el período). */
  todayViews: number;
  /** Visitas del período (primera página de cada pestaña). */
  totalVisits: number;
  /** Visitas de hoy (aunque hoy no esté en el período). */
  todayVisits: number;
  /** El día con más vistas del período; null si no hubo ninguna. */
  bestDay: { day: string; views: number } | null;
  /** Todos los días del período, con 0 los que no tuvieron vistas ni visitas. */
  days: { day: string; views: number; visits: number }[];
  /** Páginas más vistas del período. */
  /**
   * Páginas más vistas del período. `name`: el nombre actual del producto o la
   * categoría de la página, si todavía existe (si no, no viene).
   */
  topPages: { path: string; views: number; name?: string }[];
  /**
   * Categorías más vistas: vistas de su listado (`/catalogo?categoria=`) y, aparte,
   * de las fichas de los productos cuya categoría principal es hoy esa.
   */
  topCategories: { slug: string; name: string; listViews: number; productViews: number }[];
}

interface CategorySql {
  slug: string;
  name: string;
  list_views: number;
  product_views: number;
}

export async function buildPageViewsReport(
  db: Pick<PrismaClient, "pageViewDay" | "$queryRaw" | "product" | "category">,
  period: { from: string; to: string },
  now = new Date(),
): Promise<PageViewsReport> {
  const today = chileDate(now);
  const range: Prisma.DateTimeFilter = {
    gte: new Date(`${period.from}T00:00:00Z`),
    lte: new Date(`${period.to}T00:00:00Z`),
  };
  const [byDay, byPage, todayRows, byCategory] = await Promise.all([
    db.pageViewDay.groupBy({
      by: ["day"],
      where: { day: range },
      _sum: { views: true, visits: true },
    }),
    db.pageViewDay.groupBy({
      by: ["path"],
      where: { day: range },
      _sum: { views: true },
      orderBy: [{ _sum: { views: "desc" } }, { path: "asc" }],
      take: TOP_PAGES,
    }),
    db.pageViewDay.aggregate({
      where: { day: new Date(`${today}T00:00:00Z`) },
      _sum: { views: true, visits: true },
    }),
    // Listado de la categoría + fichas de los productos de su categoría principal
    // actual. Un producto suma en una sola categoría, así no se cuenta dos veces.
    db.$queryRaw<CategorySql[]>`
      WITH "v" AS (
        SELECT "path", SUM("views")::int AS "views" FROM "page_views_daily"
        WHERE "day" BETWEEN ${period.from}::date AND ${period.to}::date
          AND ("path" LIKE '/categoria/%' OR "path" LIKE '/producto/%')
        GROUP BY "path"
      ), "x" AS (
        SELECT c."id" AS "category_id", 'list' AS "kind", "v"."views"
        FROM "v" JOIN "categories" c ON "v"."path" = '/categoria/' || c."slug"
        UNION ALL
        SELECT p."category_id", 'product', "v"."views"
        FROM "v" JOIN "products" p ON "v"."path" = '/producto/' || p."slug"
      )
      SELECT c."slug", c."name",
             COALESCE(SUM("x"."views") FILTER (WHERE "x"."kind" = 'list'), 0)::int AS "list_views",
             COALESCE(SUM("x"."views") FILTER (WHERE "x"."kind" = 'product'), 0)::int AS "product_views"
      FROM "x" JOIN "categories" c ON c."id" = "x"."category_id"
      GROUP BY c."id", c."slug", c."name"
      ORDER BY 3 + 4 DESC, 3 DESC, c."name"
      LIMIT ${TOP_CATEGORIES}`,
  ]);

  const names = await currentNames(
    db,
    byPage.map((row) => row.path),
  );
  const perDay = new Map(
    byDay.map((row) => [
      dateOnly(row.day),
      { views: row._sum.views ?? 0, visits: row._sum.visits ?? 0 },
    ]),
  );
  const length = daysBetween(period.from, period.to) + 1;
  const days = Array.from({ length }, (_, i) => {
    const day = addDays(period.from, i);
    return { day, views: perDay.get(day)?.views ?? 0, visits: perDay.get(day)?.visits ?? 0 };
  });
  const total = days.reduce((sum, d) => sum + d.views, 0);
  const best = days.reduce<{ day: string; views: number } | null>(
    (top, d) =>
      d.views > 0 && (!top || d.views > top.views) ? { day: d.day, views: d.views } : top,
    null,
  );
  return {
    ...period,
    today,
    total,
    dailyAverage: Math.round((total / length) * 10) / 10,
    todayViews: todayRows._sum.views ?? 0,
    totalVisits: days.reduce((sum, d) => sum + d.visits, 0),
    todayVisits: todayRows._sum.visits ?? 0,
    bestDay: best,
    days,
    topPages: byPage.map((row) => {
      const name = names.get(row.path);
      return { path: row.path, views: row._sum.views ?? 0, ...(name ? { name } : {}) };
    }),
    topCategories: byCategory.map((row) => ({
      slug: row.slug,
      name: row.name,
      listViews: row.list_views,
      productViews: row.product_views,
    })),
  };
}

/**
 * Nombre actual de los productos y categorías de las páginas (por su slug).
 * Los que ya no existen quedan fuera: la pantalla muestra el slug guardado.
 */
async function currentNames(
  db: Pick<PrismaClient, "product" | "category">,
  paths: readonly string[],
): Promise<Map<string, string>> {
  const slugs = (prefix: string) =>
    paths.filter((p) => p.startsWith(prefix)).map((p) => p.slice(prefix.length));
  const productSlugs = slugs("/producto/");
  const categorySlugs = slugs("/categoria/");
  const [products, categories] = await Promise.all([
    productSlugs.length
      ? db.product.findMany({
          where: { slug: { in: productSlugs } },
          select: { slug: true, name: true },
        })
      : [],
    categorySlugs.length
      ? db.category.findMany({
          where: { slug: { in: categorySlugs } },
          select: { slug: true, name: true },
        })
      : [],
  ]);
  return new Map([
    ...products.map((p) => [`/producto/${p.slug}`, p.name] as const),
    ...categories.map((c) => [`/categoria/${c.slug}`, c.name] as const),
  ]);
}

// ── Productos más comprados ──────────────────────────────────────────────────

export interface TopProductsReport {
  from: string;
  to: string;
  /** Los más vendidos por monto, con el criterio del reporte de ventas. */
  products: ProductSales[];
}

/**
 * Productos más comprados del período: las primeras filas de «ventas por
 * producto» de Reportes (cobros confirmados por fecha de cobro en Chile;
 * reembolsos aparte), para que las cifras cuadren al seguir el enlace.
 */
export async function buildTopProducts(
  db: Pick<PrismaClient, "$queryRaw">,
  period: { from: string; to: string },
): Promise<TopProductsReport> {
  return { ...period, products: await salesByProduct(db, period, TOP_PRODUCTS) };
}
