import { z } from "zod";

import type { Prisma } from "../../generated/prisma/client.js";
import { errors } from "../../lib/errors.js";
import type { PrismaClient } from "../../lib/prisma.js";
import { isCalendarDate } from "../admin-orders/schemas.js";
import { chileDate, dateOnly } from "../cart/chile-date.js";

/**
 * Monitoreo del panel: vistas de la tienda por día de Chile. Solo se guardan
 * conteos por día y página: ni IP, ni cookies, ni datos del visitante. Las
 * páginas se normalizan para no guardar datos personales (el número de un
 * pedido) ni rutas inventadas.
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

/**
 * Página de la tienda que se cuenta, o null si no es de la tienda. Un producto
 * se cuenta por su slug (`productSlug` dice cuál validar contra el catálogo);
 * el seguimiento de un pedido, sin su número.
 */
export function normalizeStorePath(
  raw: string,
): { path: string; productSlug: string | null } | null {
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.length > PATH_MAX) return null;
  const clean = raw.split(/[?#]/)[0]?.toLowerCase().replace(/\/+$/, "") ?? "";
  if (clean === "") return { path: "/", productSlug: null };
  const segments = clean.slice(1).split("/");
  const [section = "", second] = segments;
  if (!STORE_SECTIONS.has(section)) return null;
  if (section === "producto" && segments.length === 2 && second && SLUG.test(second)) {
    return { path: `/producto/${second}`, productSlug: second };
  }
  const sub = segments.length === 2 ? `/${section}/${second ?? ""}` : null;
  return { path: sub && KNOWN_SUBPAGES.has(sub) ? sub : `/${section}`, productSlug: null };
}

/** Suma una vista de la página hoy (día de Chile). false si no se cuenta. */
export async function recordPageView(
  db: Pick<PrismaClient, "$executeRaw" | "product">,
  rawPath: string,
  now = new Date(),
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
  await db.$executeRaw`
    INSERT INTO "page_views_daily" ("day", "path", "views", "updated_at")
    VALUES (${chileDate(now)}::date, ${path}, 1, now())
    ON CONFLICT ("day", "path")
    DO UPDATE SET "views" = "page_views_daily"."views" + 1, "updated_at" = now()`;
  return true;
}

// ── Reporte del panel ────────────────────────────────────────────────────────

export const DEFAULT_DAYS = 30;
export const MAX_DAYS = 366;
const TOP_PAGES = 10;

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
  /** El día con más vistas del período; null si no hubo ninguna. */
  bestDay: { day: string; views: number } | null;
  /** Todos los días del período, con 0 los que no tuvieron vistas. */
  days: { day: string; views: number }[];
  /** Páginas más vistas del período. */
  topPages: { path: string; views: number }[];
}

export async function buildPageViewsReport(
  db: Pick<PrismaClient, "pageViewDay">,
  period: { from: string; to: string },
  now = new Date(),
): Promise<PageViewsReport> {
  const today = chileDate(now);
  const range: Prisma.DateTimeFilter = {
    gte: new Date(`${period.from}T00:00:00Z`),
    lte: new Date(`${period.to}T00:00:00Z`),
  };
  const [byDay, byPage, todayRows] = await Promise.all([
    db.pageViewDay.groupBy({ by: ["day"], where: { day: range }, _sum: { views: true } }),
    db.pageViewDay.groupBy({
      by: ["path"],
      where: { day: range },
      _sum: { views: true },
      orderBy: [{ _sum: { views: "desc" } }, { path: "asc" }],
      take: TOP_PAGES,
    }),
    db.pageViewDay.aggregate({
      where: { day: new Date(`${today}T00:00:00Z`) },
      _sum: { views: true },
    }),
  ]);

  const perDay = new Map(byDay.map((row) => [dateOnly(row.day), row._sum.views ?? 0]));
  const length = daysBetween(period.from, period.to) + 1;
  const days = Array.from({ length }, (_, i) => {
    const day = addDays(period.from, i);
    return { day, views: perDay.get(day) ?? 0 };
  });
  const total = days.reduce((sum, d) => sum + d.views, 0);
  const best = days.reduce<{ day: string; views: number } | null>(
    (top, d) => (d.views > 0 && (!top || d.views > top.views) ? d : top),
    null,
  );
  return {
    ...period,
    today,
    total,
    dailyAverage: Math.round((total / length) * 10) / 10,
    todayViews: todayRows._sum.views ?? 0,
    bestDay: best,
    days,
    topPages: byPage.map((row) => ({ path: row.path, views: row._sum.views ?? 0 })),
  };
}
