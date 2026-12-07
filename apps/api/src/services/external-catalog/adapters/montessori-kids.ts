import type { ScrapedProductInput } from "../sources.js";
import {
  mapShopifyProducts as mapShopify,
  shopifyAdapter,
  type ShopifyProduct,
} from "./shopify.js";

/**
 * Montessori Kids Chile (Shopify): el listado público `/products.json` trae los
 * productos en formato de datos, sin leer HTML. Línea JUNJI: los que dicen
 * «JUNJI» en el nombre, las etiquetas o el tipo de producto.
 */

const BASE = "https://montessorikidschile.cl";

const JUNJI = /\bjunji\b/i;
const str = (v: unknown) => (typeof v === "string" ? v : "");

function isJunji(p: ShopifyProduct): boolean {
  const tags = Array.isArray(p.tags) ? p.tags.join(" ") : str(p.tags);
  return JUNJI.test(`${str(p.title)} ${tags} ${str(p.product_type)}`);
}

/** Productos JUNJI de una página de `/products.json`, en la forma común. Puro. */
export function mapShopifyProducts(body: unknown): ScrapedProductInput[] {
  return mapShopify(BASE, body, isJunji);
}

export const montessoriKidsAdapter = shopifyAdapter("montessori_kids", BASE, isJunji);
