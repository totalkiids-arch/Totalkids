import type { Fetcher } from "../fetcher.js";
import {
  decodeEntities,
  firstString,
  jsonLdProducts,
  parseDimensions,
  stripHtml,
  toClp,
} from "../parse.js";
import type { ScrapedProductInput } from "../sources.js";
import type { Adapter } from "./types.js";

/**
 * Moos Deco (Jumpseller): se recorre la categoría «Muebles» (la decoración y
 * los textiles quedan fuera) y se lee cada ficha. Los datos vienen de su
 * schema.org Product (nombre, descripción, precio, SKU) y la galería, de las
 * fotos originales de la página.
 */

const BASE = "https://www.moos.cl";
const LISTING = `${BASE}/muebles`;
const MAX_PAGES = 15;
const MAX_PRODUCTS = 300;
const IMAGE_HOST = "https://cdnx.jumpseller.com/moos-deco/image/";

type Json = Record<string, unknown>;

/** Enlaces a fichas de una página del listado, sin repetir. Puro. */
export function mapMoosListing(html: string): string[] {
  const links = new Set<string>();
  for (const match of html.matchAll(
    /href="(\/[a-z0-9][a-z0-9-]*)"[^>]*class="[^"]*product-block__anchor/gi,
  )) {
    links.add(`${BASE}${match[1] ?? ""}`);
  }
  return [...links];
}

/** Texto de Jumpseller: a veces viene con las entidades escapadas dos veces (&amp;nbsp;). */
function clean(value: unknown): string {
  return decodeEntities(decodeEntities(typeof value === "string" ? value : ""))
    .replace(/\u00a0/g, " ")
    .trim();
}

/** Fotos originales de la galería (una por id, en orden), sin las versiones redimensionadas. */
function galleryImages(html: string): string[] {
  const byId = new Map<string, string>();
  const escaped = IMAGE_HOST.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  const pattern = new RegExp(`${escaped}(\\d+)/[A-Za-z0-9_%.-]+\\.(?:jpe?g|png|webp)`, "gi");
  for (const match of html.matchAll(pattern)) {
    const id = match[1] ?? "";
    if (!byId.has(id)) byId.set(id, match[0]);
  }
  return [...byId.values()];
}

/** Descripción de la ficha (bloque «Descripción»), con sus párrafos y saltos de línea. */
function pageDescription(html: string): string {
  const block = /class="product-page__body"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/i.exec(html)?.[1];
  return block
    ? stripHtml(block)
        .replace(/\u00a0/g, " ")
        .trim()
    : "";
}

/** Una ficha de producto en la forma común; null si la página no trae un Product. Puro. */
export function mapMoosProduct(url: string, html: string): ScrapedProductInput | null {
  const product = jsonLdProducts(html)[0];
  if (!product) return null;
  const offers = (Array.isArray(product.offers) ? product.offers[0] : product.offers) as
    Json | undefined;
  const low = toClp(offers?.lowPrice ?? offers?.price);
  const high = toClp(offers?.highPrice);
  const currency = typeof offers?.priceCurrency === "string" ? offers.priceCurrency : "CLP";
  const description = pageDescription(html) || clean(product.description);
  const gallery = galleryImages(html);
  const mainImage = firstString(product.image);
  // La galería trae las originales; la del schema.org solo si no hay galería.
  const images = gallery.length > 0 ? gallery : mainImage ? [mainImage] : [];
  const slug = new URL(url).pathname.replace(/^\/+|\/+$/g, "");
  return {
    externalId: typeof product.sku === "string" && product.sku ? product.sku : slug,
    url,
    name: clean(product.name),
    originCategory: clean(product.category) || "Muebles",
    sku: typeof product.sku === "string" ? product.sku : null,
    price: currency === "CLP" ? low : null,
    priceNote: low !== null && high !== null && high > low ? "Desde (varias opciones)" : null,
    dimensions: parseDimensions(description),
    imageUrl: images[0] ?? null,
    images,
    description: description || null,
    details: [],
  };
}

export const moosAdapter: Adapter = {
  source: "moos",
  async collect(fetcher: Fetcher) {
    const urls: string[] = [];
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const found = mapMoosListing(await fetcher.text(`${LISTING}?page=${String(page)}`));
      const fresh = found.filter((u) => !urls.includes(u));
      if (fresh.length === 0) break;
      urls.push(...fresh);
    }
    const items: ScrapedProductInput[] = [];
    for (const url of urls.slice(0, MAX_PRODUCTS)) {
      const item = mapMoosProduct(url, await fetcher.text(url));
      if (item) items.push(item);
    }
    return items;
  },
};
