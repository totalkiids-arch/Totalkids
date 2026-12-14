import { z } from "zod";

import { isInternalHref, type StoreBanner } from "../domain/banner";

/* Traducción de GET /banners (apps/api/openapi.yaml). Puro, para poder probarlo. */

const ApiPublicBannerList = z.object({
  items: z.array(
    z.object({ id: z.string(), title: z.string(), text: z.string(), href: z.string() }),
  ),
});

/**
 * Banners de la portada. Un cuerpo inesperado da una lista vacía, y un destino
 * que no sea una ruta interna se descarta (no se renderiza un enlace inseguro).
 */
export function toStoreBanners(body: unknown): StoreBanner[] {
  const parsed = ApiPublicBannerList.safeParse(body);
  if (!parsed.success) return [];
  return parsed.data.items
    .filter((b) => isInternalHref(b.href))
    .map(({ id, title, text, href }) => ({ id, title, text, href }));
}
