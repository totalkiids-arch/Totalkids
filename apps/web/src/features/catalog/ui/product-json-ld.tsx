import { categoryPath } from "@/shared/config/catalog-paths";
import { site } from "@/shared/config/site";
import { absoluteUrl } from "@/shared/config/site-url";

import { CATEGORIES } from "../domain/product";
import type { ProductDetail } from "../domain/product-detail";

/**
 * Datos estructurados schema.org (RNF-10): el producto con sus fotos y ofertas, y
 * la ruta de navegación (BreadcrumbList) para que Google la muestre en el resultado.
 * Las ofertas se publican solo cuando hay precio: un marcador "[PRECIO]" no debe
 * llegar a los buscadores.
 */
export function ProductJsonLd({ product }: { product: ProductDetail }) {
  const url = absoluteUrl(`/producto/${product.slug}`);
  const offers = product.variants
    .filter((v) => v.price !== null)
    .map((v) => ({
      "@type": "Offer",
      url,
      sku: v.sku,
      price: v.price,
      priceCurrency: "CLP",
      itemCondition: "https://schema.org/NewCondition",
      availability:
        v.available > 0 ? "https://schema.org/InStock" : "https://schema.org/MadeToOrder",
      seller: { "@type": "Organization", name: site.name },
    }));

  const category = CATEGORIES.find((c) => c.slug === product.categories[0]);
  const crumbs = [
    { name: "Inicio", path: "/" as const },
    { name: "Productos", path: "/catalogo" as const },
    ...(category
      ? [
          {
            name: category.label,
            path: categoryPath(category.slug),
          },
        ]
      : []),
    { name: product.name, path: `/producto/${product.slug}` as const },
  ];

  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        name: product.name,
        description: product.summary,
        url,
        image: product.images.map((image) => toAbsolute(image.src)),
        category: product.category,
        brand: { "@type": "Brand", name: site.name },
        sku: product.variants[0]?.sku,
        ...(offers.length > 0 ? { offers } : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: crumbs.map((crumb, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: crumb.name,
          item: absoluteUrl(crumb.path),
        })),
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      // Escapa "<" para que ningún texto pueda cerrar la etiqueta <script>.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

/** Las fotos pueden venir como ruta del sitio o como URL completa del almacenamiento. */
function toAbsolute(src: string): string {
  return /^https?:\/\//.test(src) ? src : absoluteUrl(`/${src.replace(/^\/+/, "")}`);
}
