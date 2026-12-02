// Raíz de composición de "monitoring": conecta los puertos con sus adaptadores.
import { chileDay } from "@/shared/lib/chile-time";
import { isPanelApiError } from "@/shared/lib/panel-errors";

import type { PageViewRecorder, PageViewsReader } from "./application/ports";
import {
  lastDays,
  parseGrouping,
  parseMonitoringPeriod,
  type Grouping,
  type MonitoringPeriod,
  type PageViewsReport,
  type TopProductsReport,
} from "./domain/page-views";
import { apiPageViewRecorder, apiPageViewsReader } from "./infrastructure/api-page-views";

const reader: PageViewsReader = apiPageViewsReader;
const recorder: PageViewRecorder = apiPageViewRecorder;

type Params = Record<string, string | string[] | undefined>;

/** Navegadores automáticos (buscadores, vistas previas): no son visitas. */
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor/i;

/** Caso de uso: contar una vista (y, si es la primera de la pestaña, una visita). */
export async function recordPageView(
  path: string,
  userAgent: string | null,
  visit = false,
): Promise<void> {
  if (!userAgent || BOT.test(userAgent)) return;
  await recorder.record(path.slice(0, 400), visit);
}

export interface MonitoringData {
  report: PageViewsReport;
  /** null si la API no pudo darlos: el resto del monitoreo se muestra igual. */
  topProducts: TopProductsReport | null;
  grouping: Grouping;
  error?: string;
}

/**
 * Caso de uso: vistas y visitas del período de la URL, agrupadas como pide
 * `?agrupar=`, y los productos más comprados del mismo período. Si el período
 * no es válido (aquí o para la API), muestra los últimos 30 días con el error.
 */
export async function getPageViews(params: Params): Promise<MonitoringData> {
  const grouping = parseGrouping(params);
  const { report, error } = await readPageViews(params);
  const topProducts = await readTopProducts(report);
  return { report, topProducts, grouping, ...(error ? { error } : {}) };
}

async function readPageViews(params: Params): Promise<{ report: PageViewsReport; error?: string }> {
  const today = chileDay(new Date().toISOString());
  const parsed = parseMonitoringPeriod(params, today);
  if (!parsed.ok) return { report: await reader.get(parsed.period), error: parsed.error };
  try {
    return { report: await reader.get(parsed.period) };
  } catch (error) {
    if (!isPanelApiError(error) || error.kind !== "validation") throw error;
    const message = error.fieldErrors.from ?? error.fieldErrors.to ?? error.message;
    return { report: await reader.get(lastDays(30, today)), error: message };
  }
}

/** Los más comprados no deben dejar sin el resto de la pantalla si fallan (salvo la sesión). */
async function readTopProducts(period: MonitoringPeriod): Promise<TopProductsReport | null> {
  try {
    return await reader.topProducts({ from: period.from, to: period.to });
  } catch (error) {
    if (isPanelApiError(error) && (error.kind === "unauthorized" || error.kind === "forbidden")) {
      throw error;
    }
    return null;
  }
}
