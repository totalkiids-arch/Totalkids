/**
 * URLs del catálogo. La categoría va en la ruta (`/catalogo/cunas`), no en la
 * consulta: es la URL que se indexa y se comparte. El resto de la consulta
 * (búsqueda, filtros, orden, página) sigue en el query string.
 *
 * TypeScript puro (sin Next.js): lo usan también las capas de dominio.
 */

export const CATALOG_PATH = "/catalogo";

/** URL de una categoría del catálogo: `/catalogo/<slug>`. */
export function categoryPath(slug: string): `/catalogo/${string}` {
  return `${CATALOG_PATH}/${encodeURIComponent(slug)}`;
}
