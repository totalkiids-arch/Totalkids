import type { Fetcher } from "../fetcher.js";
import { decodeEntities, toClp } from "../parse.js";
import type { ScrapedProductInput } from "../sources.js";
import type { Adapter } from "./types.js";

/**
 * Mobiland (sitio propio): la categoría «Muebles educacionales JUNJI» lista
 * todos sus muebles JUNJI en una página, con nombre, precio, foto y enlace a la
 * ficha. Se lee esa sola página (sus subcategorías repiten los mismos).
 */

const BASE = "https://www.mobiland.cl";
const CATEGORY = `${BASE}/Muebles-educacionales-junji/`;

const clean = (text: string) => decodeEntities(text).replace(/\s+/g, " ").trim();

/** Muebles del listado de una categoría de Mobiland. Puro. */
export function mapMobilandListing(html: string): ScrapedProductInput[] {
  const items: ScrapedProductInput[] = [];
  // Cada producto: <div class="product-wrap"> … hasta el siguiente.
  for (const block of html.split(/<div class="product-wrap">/).slice(1)) {
    const link = /href="(\/mobiland\/paginas\/([^"/]+)\/index\.html)"/.exec(block);
    const name = /class="product-name">\s*(?:<[^>]+>\s*)*([^<]+)</.exec(block);
    if (!link?.[1] || !link[2] || !name?.[1]) continue;
    const price = /class="new-price">\s*([^<]+)</.exec(block)?.[1] ?? "";
    const image = /<img[^>]+src="([^"]+)"/.exec(block)?.[1] ?? null;
    items.push({
      externalId: link[2],
      url: new URL(link[1], BASE).href,
      name: clean(name[1]),
      originCategory: "Muebles educacionales JUNJI",
      // "$20.900.-" → 20900
      price: toClp(price.replace(/[^\d]/g, "")),
      imageUrl: image ? new URL(image, BASE).href : null,
    });
  }
  return items;
}

export const mobilandAdapter: Adapter = {
  source: "mobiland",
  async collect(fetcher: Fetcher) {
    return mapMobilandListing(await fetcher.text(CATEGORY));
  },
};
