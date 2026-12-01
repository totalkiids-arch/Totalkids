// Raíz de composición de "works": conecta los puertos con sus adaptadores.
import type { PublishedWorks, WorkAdmin } from "./application/ports";
import { apiPublishedWorks, STORE_WORKS_TAG } from "./infrastructure/api-published-works";
import { apiWorkAdmin } from "./infrastructure/api-work-admin";

export const workAdmin: WorkAdmin = apiWorkAdmin;

const publishedWorks: PublishedWorks = apiPublishedWorks;

/** Etiqueta de la caché de trabajos del inicio (la invalidan las acciones del panel). */
export { STORE_WORKS_TAG };

/** Caso de uso: trabajos publicados para el inicio (hasta 6). Vacío si la API no responde. */
export function listPublishedWorks() {
  return publishedWorks.list();
}
