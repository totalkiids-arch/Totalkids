// Raíz de composición de "monitoring": conecta los puertos con sus adaptadores.
import { chileDay } from "@/shared/lib/chile-time";
import { isPanelApiError } from "@/shared/lib/panel-errors";

import type { PageViewRecorder, PageViewsReader } from "./application/ports";
import { lastDays, parseMonitoringPeriod, type PageViewsReport } from "./domain/page-views";
import { apiPageViewRecorder, apiPageViewsReader } from "./infrastructure/api-page-views";

const reader: PageViewsReader = apiPageViewsReader;
const recorder: PageViewRecorder = apiPageViewRecorder;

type Params = Record<string, string | string[] | undefined>;

/** Navegadores automáticos (buscadores, vistas previas): no son visitas. */
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor/i;

/** Caso de uso: contar una vista de una página de la tienda. */
export async function recordPageView(path: string, userAgent: string | null): Promise<void> {
  if (!userAgent || BOT.test(userAgent)) return;
  await recorder.record(path.slice(0, 400));
}

/**
 * Caso de uso: vistas diarias del período de la URL. Si el período no es
 * válido (aquí o para la API), muestra los últimos 30 días con el error.
 */
export async function getPageViews(
  params: Params,
): Promise<{ report: PageViewsReport; error?: string }> {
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
