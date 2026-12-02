import type { MonitoringPeriod, PageViewsReport, TopProductsReport } from "../domain/page-views";

/**
 * Puertos del monitoreo. Los implementa la API: el registro de una vista
 * (POST /page-views, público) y su lectura en el panel
 * (GET /admin/monitoring/page-views y /top-products, solo Administrador).
 */
export interface PageViewsReader {
  get(period: MonitoringPeriod): Promise<PageViewsReport>;
  /** Productos más comprados del período, con el criterio de Reportes. */
  topProducts(period: MonitoringPeriod): Promise<TopProductsReport>;
}

export interface PageViewRecorder {
  /**
   * Suma una vista de la página y, si `visit`, una visita (primera página de la
   * pestaña). Nunca lanza: si falla, no se cuenta.
   */
  record(path: string, visit: boolean): Promise<void>;
}
