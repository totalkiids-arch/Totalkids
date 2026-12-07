import type { ExternalSource } from "../../../generated/prisma/enums.js";
import type { Fetcher } from "../fetcher.js";
import { parseDimensions, stripHtml, toClp } from "../parse.js";
import type { ScrapedProductInput } from "../sources.js";
import type { Adapter } from "./types.js";

/**
 * Tiendas Shopify: el listado público `/products.json` trae los productos en
 * formato de datos (nombre, descripción, fotos, opciones y precios de cada
 * variante), sin leer HTML.
 */

const PAGE_SIZE = 250;
const MAX_PAGES = 10;

export interface ShopifyProduct {
  id?: unknown;
  handle?: unknown;
  title?: unknown;
  body_html?: unknown;
  product_type?: unknown;
  tags?: unknown;
  options?: { name?: unknown; values?: unknown }[];
  variants?: { price?: unknown; sku?: unknown }[];
  images?: { src?: unknown }[];
}

const str = (v: unknown) => (typeof v === "string" ? v : "");

/** Opciones de Shopify («Title» = producto sin opciones) como detalles. */
function optionDetails(p: ShopifyProduct): { label: string; value: string }[] {
  return (p.options ?? []).flatMap((o) => {
    const label = str(o.name);
    const values = Array.isArray(o.values) ? o.values.map(str).filter(Boolean) : [];
    if (!label || label === "Title" || values.length === 0) return [];
    return [{ label, value: values.join(", ") }];
  });
}

/** Productos de una página de `/products.json`, en la forma común. Puro. */
export function mapShopifyProducts(
  base: string,
  body: unknown,
  keep: (p: ShopifyProduct) => boolean = () => true,
): ScrapedProductInput[] {
  const products = (body as { products?: ShopifyProduct[] } | null)?.products;
  if (!Array.isArray(products)) return [];
  return products.filter(keep).map((p) => {
    const prices = [...new Set((p.variants ?? []).map((v) => toClp(v.price)))].filter(
      (v): v is number => v !== null,
    );
    const handle = str(p.handle);
    const text = stripHtml(str(p.body_html));
    const images = (p.images ?? []).map((i) => str(i.src)).filter(Boolean);
    return {
      externalId: str(p.id) || String(p.id ?? handle),
      url: `${base}/products/${encodeURIComponent(handle)}`,
      name: str(p.title),
      originCategory: str(p.product_type) || null,
      sku: str(p.variants?.[0]?.sku) || null,
      price: prices.length > 0 ? Math.min(...prices) : null,
      priceNote: prices.length > 1 ? "Desde (varias opciones)" : null,
      dimensions: parseDimensions(text),
      imageUrl: images[0] ?? null,
      images,
      description: text || null,
      details: optionDetails(p),
    };
  });
}

/** Adaptador para una tienda Shopify; `keep` elige qué productos se guardan. */
export function shopifyAdapter(
  source: ExternalSource,
  base: string,
  keep?: (p: ShopifyProduct) => boolean,
): Adapter {
  return {
    source,
    async collect(fetcher: Fetcher) {
      const items: ScrapedProductInput[] = [];
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        const body = await fetcher.json(
          `${base}/products.json?limit=${String(PAGE_SIZE)}&page=${String(page)}`,
        );
        const count = (body as { products?: unknown[] } | null)?.products?.length ?? 0;
        items.push(...mapShopifyProducts(base, body, keep));
        if (count < PAGE_SIZE) break;
      }
      return items;
    },
  };
}
