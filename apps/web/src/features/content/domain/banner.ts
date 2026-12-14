/**
 * Banners de la portada (RF-28). Dominio puro.
 *
 * Un banner es un mensaje destacado con un enlace a una página de la propia
 * tienda. El destino solo puede ser una ruta interna: nada de http:,
 * javascript: ni rutas "//dominio" que el navegador trata como externas. El
 * panel ya no los edita; la portada sigue mostrando los que publique la API.
 */

/** Banner publicado, tal como lo muestra la portada (GET /banners). */
export interface StoreBanner {
  id: string;
  title: string;
  text: string;
  /** Ruta interna, p. ej. "/catalogo/junji". */
  href: string;
}

const HREF_MAX = 200;

/** Destino usado cuando un enlace guardado no es seguro (como safeLink de la maqueta). */
export const FALLBACK_HREF = "/catalogo";

/**
 * Ruta interna de la tienda: empieza con "/" pero no con "//" (que sería otro
 * dominio), sin barras invertidas, espacios ni caracteres de control. Así se
 * descartan http:, javascript:, data: y similares.
 */
export function isInternalHref(href: string): boolean {
  if (href.length === 0 || href.length > HREF_MAX) return false;
  if (!href.startsWith("/") || href.startsWith("//")) return false;
  if (href.includes("\\")) return false;
  // eslint-disable-next-line no-control-regex
  return !/[\s\u0000-\u001f\u007f]/.test(href);
}

/** El destino si es interno; si no, el catálogo. Para no renderizar un enlace inseguro. */
export function safeBannerHref(href: string): string {
  return isInternalHref(href) ? href : FALLBACK_HREF;
}
