// Raíz de composición de "content": conecta los puertos con sus adaptadores.
import type { PublishedBanners } from "./application/ports";
import { apiPublishedBanners } from "./infrastructure/api-published-banners";

const publishedBanners: PublishedBanners = apiPublishedBanners;

/** Caso de uso: banners publicados para la portada (RF-28). Vacío si la API no responde. */
export function listPublishedBanners() {
  return publishedBanners.list();
}
