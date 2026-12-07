import type {
  DraftResult,
  ExternalPage,
  ExternalQuery,
  ExternalSource,
  StatusAction,
  SyncRequestResult,
} from "../domain/external-product";

/**
 * Puerto: catálogo externo Línea JUNJI en el panel. Lo implementa la API
 * (GET/PATCH /admin/external-products, POST …/{id}/draft y POST …/sync, solo
 * Administrador).
 */
export interface ExternalCatalog {
  list(query: ExternalQuery): Promise<ExternalPage>;
  /** Revisar, descartar o volver a nuevo. false si el mueble ya no existe o cambió. */
  setStatus(id: string, status: StatusAction): Promise<boolean>;
  /** Crea un producto en borrador en Línea JUNJI (sin fotos ni texto ajenos). */
  createDraft(id: string): Promise<DraftResult>;
  /** «Revisar ahora»: encola la revisión de un sitio (o de todos); la hace el worker. */
  requestSync(source?: ExternalSource): Promise<SyncRequestResult>;
}
