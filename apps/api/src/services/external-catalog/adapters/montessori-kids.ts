import type { Fetcher } from "../fetcher.js";
import { parseDimensions, stripHtml, toClp } from "../parse.js";
import type { ScrapedProductInput } from "../sources.js";
import type { Adapter } from "./types.js";

/**
 * Montessori Kids Chile (Shopify): el listado público `/products.json` trae los
 * productos en formato de datos, sin leer HTML. Línea JUNJI: los que dicen
 * «JUNJI» en el nombre, las etiquetas o el tipo de producto.
 */

const BASE = "https://montessorikidschile.cl";
const PAGE_SIZE = 250;
const MAX_PAGES = 10;

interface ShopifyProduct {
  id?: unknown;
  handle?: unknown;
  title?: unknown;
  body_html?: unknown;
  product_type?: unknown;
  tags?: unknown;
  variants?: { price?: unknown; sku?: unknown }[];
  images?: { src?: unknown }[];
}

const JUNJI = /\bjunji\b/i;
const str = (v: unknown) => (typeof v === "string" ? v : "");

function isJunji(p: ShopifyProduct): boolean {
  const tags = Array.isArray(p.tags) ? p.tags.join(" ") : str(p.tags);
  return JUNJI.test(`${str(p.title)} ${tags} ${str(p.product_type)}`);
}

/** Productos JUNJI de una página de `/products.json`, en la forma común. Puro. */
export function mapShopifyProducts(body: unknown): ScrapedProductInput[] {
  const products = (body as { products?: ShopifyProduct[] } | null)?.products;
  if (!Array.isArray(products)) return [];
  return products.filter(isJunji).map((p) => {
    const prices = [...new Set((p.variants ?? []).map((v) => toClp(v.price)))].filter(
      (v): v is number => v !== null,
    );
    const handle = str(p.handle);
    const text = stripHtml(str(p.body_html));
    return {
      externalId: str(p.id) || String(p.id ?? handle),
      url: `${BASE}/products/${encodeURIComponent(handle)}`,
      name: str(p.title),
      originCategory: str(p.product_type) || null,
      sku: str(p.variants?.[0]?.sku) || null,
      price: prices.length > 0 ? Math.min(...prices) : null,
      priceNote: prices.length > 1 ? "Desde (varias opciones)" : null,
      dimensions: parseDimensions(text),
      imageUrl: str(p.images?.[0]?.src) || null,
    };
  });
}

export const montessoriKidsAdapter: Adapter = {
  source: "montessori_kids",
  async collect(fetcher: Fetcher) {
    const items: ScrapedProductInput[] = [];
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const body = await fetcher.json(
        `${BASE}/products.json?limit=${String(PAGE_SIZE)}&page=${String(page)}`,
      );
      const count = (body as { products?: unknown[] } | null)?.products?.length ?? 0;
      items.push(...mapShopifyProducts(body));
      if (count < PAGE_SIZE) break;
    }
    return items;
  },
};
