import type { Fetcher } from "../fetcher.js";
import { decodeEntities, sentenceCase } from "../parse.js";
import type { ScrapedProductInput } from "../sources.js";
import type { Adapter } from "./types.js";

/**
 * Bracace (WordPress con un plugin de catálogo): la categoría «Mobiliario
 * JUNJI» lista sus productos en varias páginas, con nombre, foto y enlace. No
 * publica precios (vende por cotización): se guardan «a cotizar».
 */

const BASE = "https://bracace.cl";
const CATEGORY = `${BASE}/products-category/mobiliario-junji/`;
/** Tope de páginas del listado por revisión: hoy son 4. */
const MAX_PAGES = 10;

/** Productos de una página del listado y las páginas siguientes que enlaza. Puro. */
export function mapBracaceListing(html: string): { items: ScrapedProductInput[]; pages: string[] } {
  const items: ScrapedProductInput[] = [];
  for (const block of html.split(/<div class="archive-listing /).slice(1)) {
    const link = /href="(https:\/\/bracace\.cl\/catalogo\/([^"/]+)\/?)"/.exec(block);
    const name = /class="product-name">\s*([^<]+)</.exec(block);
    if (!link?.[1] || !link[2] || !name?.[1]) continue;
    const image = /<img[^>]+src="(https:\/\/[^"]+)"/.exec(block)?.[1] ?? null;
    items.push({
      externalId: link[2],
      url: link[1],
      name: sentenceCase(decodeEntities(name[1])),
      originCategory: "Mobiliario JUNJI",
      price: null,
      priceNote: "A cotizar",
      imageUrl: image,
    });
  }
  const pages = [
    ...new Set(
      [
        ...html.matchAll(
          /href="(https:\/\/bracace\.cl\/products-category\/mobiliario-junji\/page\/\d+\/?)"/g,
        ),
      ].map((m) => m[1] ?? ""),
    ),
  ].filter(Boolean);
  return { items, pages };
}

export const bracaceAdapter: Adapter = {
  source: "bracace",
  async collect(fetcher: Fetcher) {
    const items = new Map<string, ScrapedProductInput>();
    const queue = [CATEGORY];
    const seen = new Set<string>();
    while (queue.length > 0 && seen.size < MAX_PAGES) {
      const url = queue.shift() ?? "";
      if (seen.has(url)) continue;
      seen.add(url);
      const page = mapBracaceListing(await fetcher.text(url));
      for (const item of page.items) items.set(item.externalId, item);
      for (const next of page.pages) if (!seen.has(next)) queue.push(next);
    }
    return [...items.values()];
  },
};
