// Raíz de composición de "home": conecta los puertos con sus adaptadores.
import type { HomeAdmin, HomeContentSource } from "./application/ports";
import { apiHomeAdmin } from "./infrastructure/api-home-admin";
import { apiHomeContent, HOME_CONTENT_TAG } from "./infrastructure/api-home-content";

export const homeAdmin: HomeAdmin = apiHomeAdmin;

const homeContent: HomeContentSource = apiHomeContent;

/** Etiqueta de la caché de la portada (la invalida el panel al cambiarla). */
export { HOME_CONTENT_TAG };

/** Caso de uso: carrusel y mapa de la portada; null si la API no responde. */
export function getHomeContent() {
  return homeContent.current();
}
