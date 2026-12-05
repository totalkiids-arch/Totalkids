import type { Fetcher } from "../fetcher.js";
import {
  decodeEntities,
  firstString,
  jsonLdProducts,
  parseDimensions,
  sentenceCase,
  toClp,
} from "../parse.js";
import type { ScrapedProductInput } from "../sources.js";
import type { Adapter } from "./types.js";

/**
 * Clic Innova (Jumpseller): el mapa del sitio lista las fichas; las de Línea
 * JUNJI llevan «junji» en la dirección. Cada ficha trae nombre, precio, foto y
 * descripción (con las medidas) en un bloque schema.org (JSON-LD).
 */

const BASE = "https://www.clicinnova.cl";
const SITEMAP = `${BASE}/sitemap_1.xml`;
/** Tope de fichas por revisión: hoy son unas 15. */
const MAX_PAGES = 80;

/** Fichas JUNJI del mapa del sitio, sin la versión en inglés (/en/…). Puro. */
export function junjiUrlsFromSitemap(xml: string): string[] {
  const urls = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) =>
    decodeEntities(m[1] ?? ""),
  );
  return [
    ...new Set(
      urls.filter((raw) => {
        try {
          const url = new URL(raw);
          const path = url.pathname.toLowerCase();
          return (
            url.hostname.endsWith("clicinnova.cl") &&
            /junji/.test(path) &&
            !/^\/en(\/|$)/.test(path) &&
            path.split("/").filter(Boolean).length === 1
          );
        } catch {
          return false;
        }
      }),
    ),
  ];
}

/** Mueble de una ficha de Clic Innova, o null si la página no es un producto. Puro. */
export function mapClicInnovaPage(html: string, pageUrl: string): ScrapedProductInput | null {
  const product = jsonLdProducts(html)[0];
  if (!product) return null;
  const offers = (Array.isArray(product.offers) ? product.offers[0] : product.offers) as
    Record<string, unknown> | undefined;
  const description = typeof product.description === "string" ? product.description : "";
  const url = firstString(product.url) ?? pageUrl;
  const slug = new URL(url, pageUrl).pathname.replace(/^\/+|\/+$/g, "");
  return {
    externalId: slug || pageUrl,
    url: new URL(url, pageUrl).href,
    name: sentenceCase(firstString(product.name) ?? ""),
    originCategory: typeof product.category === "string" ? sentenceCase(product.category) : null,
    sku: typeof product.sku === "string" ? product.sku : null,
    price: toClp(offers?.price),
    dimensions: parseDimensions(description),
    imageUrl: firstString(product.image),
  };
}

export const clicInnovaAdapter: Adapter = {
  source: "clic_innova",
  async collect(fetcher: Fetcher) {
    const urls = junjiUrlsFromSitemap(await fetcher.text(SITEMAP)).slice(0, MAX_PAGES);
    const items: ScrapedProductInput[] = [];
    for (const url of urls) {
      const item = mapClicInnovaPage(await fetcher.text(url), url);
      if (item) items.push(item);
    }
    return items;
  },
};
