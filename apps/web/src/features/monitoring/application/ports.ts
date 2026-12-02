import type { MonitoringPeriod, PageViewsReport } from "../domain/page-views";

/**
 * Puertos del monitoreo. Los implementa la API: el registro de una vista
 * (POST /page-views, público) y su lectura en el panel
 * (GET /admin/monitoring/page-views, solo Administrador).
 */
export interface PageViewsReader {
  get(period: MonitoringPeriod): Promise<PageViewsReport>;
}

export interface PageViewRecorder {
  /** Suma una vista de la página. Nunca lanza: si falla, la vista no se cuenta. */
  record(path: string): Promise<void>;
}
