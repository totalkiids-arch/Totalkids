import type { Route } from "next";

/**
 * Qué se indexa (RNF-10). Las páginas públicas van al sitemap; carrito,
 * checkout, seguimiento de pedidos, baja del newsletter, panel y rutas internas
 * quedan fuera de los buscadores (además llevan `robots: noindex` en su metadata).
 */

/** Páginas públicas fijas del sitemap, con su prioridad relativa. */
export const PUBLIC_PAGES = [
  { path: "/", priority: 1 },
  { path: "/catalogo", priority: 0.9 },
  { path: "/servicios", priority: 0.7 },
  { path: "/nosotros", priority: 0.5 },
  { path: "/servicios/solicitar", priority: 0.5 },
  { path: "/suscripcion", priority: 0.3 },
  { path: "/politicas", priority: 0.3 },
] as const satisfies readonly { path: Route; priority: number }[];

/** Rutas que no se rastrean. */
export const NOINDEX_PATHS = [
  "/carrito",
  "/checkout",
  "/seguimiento",
  "/suscripcion/baja",
  "/admin",
  "/api",
  "/dev",
] as const;
