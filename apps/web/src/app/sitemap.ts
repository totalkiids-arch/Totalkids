import type { MetadataRoute } from "next";

import { listPublishedProducts, listStoreCategories } from "@/features/catalog";
import { categoryPath } from "@/shared/config/catalog-paths";
import { PUBLIC_PAGES } from "@/shared/config/indexing";
import { absoluteUrl } from "@/shared/config/site-url";

/** Las fotos pueden venir como ruta del sitio o como URL completa del almacenamiento. */
function absoluteImage(src: string): string {
  return /^https?:\/\//.test(src) ? src : absoluteUrl(`/${src.replace(/^\/+/, "")}`);
}

/**
 * Sitemap de las páginas públicas activas (RNF-10): portada, catálogo, cada
 * categoría activa (también las agregadas desde el panel) con su URL propia,
 * fichas publicadas con su foto principal (Google Imágenes), servicios,
 * suscripción y políticas. Carrito, checkout, seguimiento y panel no se incluyen.
 *
 * Sin API, las categorías son las de partida y no hay fichas: el sitemap
 * nunca queda vacío.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, products] = await Promise.all([
    listStoreCategories(),
    listPublishedProducts(),
  ]);
  return [
    ...PUBLIC_PAGES.map(({ path, priority }) => ({ url: absoluteUrl(path), priority })),
    ...categories.map((category) => ({
      url: absoluteUrl(categoryPath(category.slug)),
      priority: 0.8,
    })),
    ...products.map((product) => ({
      url: absoluteUrl(`/producto/${encodeURIComponent(product.slug)}`),
      priority: 0.6,
      ...(product.image ? { images: [absoluteImage(product.image.src)] } : {}),
    })),
  ];
}
