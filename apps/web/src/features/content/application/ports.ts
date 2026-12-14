import type { StoreBanner } from "../domain/banner";

/**
 * Puerto: banners publicados en la portada (GET /banners, sin sesión). Si la
 * API no responde devuelve una lista vacía: la tienda nunca se cae por esto.
 */
export interface PublishedBanners {
  list(): Promise<StoreBanner[]>;
}
