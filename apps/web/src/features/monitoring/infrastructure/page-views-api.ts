import { z } from "zod";

import { unavailableError } from "@/shared/lib/panel-errors";

import type { PageViewsReport, TopProductsReport } from "../domain/page-views";

/*
 * Traducción de GET /admin/monitoring/page-views y /top-products
 * (apps/api/openapi.yaml) al panel. Puro para poder probarlo. Un cuerpo inesperado cuenta como API no
 * disponible.
 */
const count = z.number().int().min(0);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const ApiPageViews = z.object({
  from: day,
  to: day,
  today: day,
  total: count,
  dailyAverage: z.number().min(0),
  todayViews: count,
  totalVisits: count,
  todayVisits: count,
  bestDay: z.object({ day, views: count }).nullable(),
  days: z.array(z.object({ day, views: count, visits: count })),
  topPages: z.array(z.object({ path: z.string(), views: count, name: z.string().optional() })),
  topCategories: z.array(
    z.object({ slug: z.string(), name: z.string(), listViews: count, productViews: count }),
  ),
});

const ApiTopProducts = z.object({
  from: day,
  to: day,
  products: z.array(
    z.object({ name: z.string(), sku: z.string(), units: count, amount: z.number().int() }),
  ),
});

export function toPageViewsReport(body: unknown): PageViewsReport {
  const parsed = ApiPageViews.safeParse(body);
  if (!parsed.success) throw unavailableError();
  return parsed.data;
}

export function toTopProducts(body: unknown): TopProductsReport {
  const parsed = ApiTopProducts.safeParse(body);
  if (!parsed.success) throw unavailableError();
  return parsed.data;
}
