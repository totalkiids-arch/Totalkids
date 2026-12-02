import { z } from "zod";

import { unavailableError } from "@/shared/lib/panel-errors";

import type { PageViewsReport } from "../domain/page-views";

/*
 * Traducción de GET /admin/monitoring/page-views (apps/api/openapi.yaml) al
 * panel. Puro para poder probarlo. Un cuerpo inesperado cuenta como API no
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
  bestDay: z.object({ day, views: count }).nullable(),
  days: z.array(z.object({ day, views: count })),
  topPages: z.array(z.object({ path: z.string(), views: count })),
});

export function toPageViewsReport(body: unknown): PageViewsReport {
  const parsed = ApiPageViews.safeParse(body);
  if (!parsed.success) throw unavailableError();
  return parsed.data;
}
