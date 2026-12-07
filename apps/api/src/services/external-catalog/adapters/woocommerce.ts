import type { ExternalSource } from "../../../generated/prisma/enums.js";
import type { Fetcher } from "../fetcher.js";
import { decodeEntities, parseDimensions, stripHtml } from "../parse.js";
import type { ScrapedProductInput } from "../sources.js";
import type { Adapter } from "./types.js";

/**
 * Tiendas WooCommerce (WordPress): la API pública de la tienda
 * (`/wp-json/wc/store/v1/products`, la misma que usa el carrito del sitio)
 * entrega cada producto como datos: descripción, fotos, categorías, atributos,
 * medidas y precios. No requiere sesión ni lee HTML.
 */

const PAGE_SIZE = 100;
const MAX_PAGES = 30;

interface WooProduct {
  id?: unknown;
  name?: unknown;
  permalink?: unknown;
  sku?: unknown;
  description?: unknown;
  short_description?: unknown;
  prices?: {
    price?: unknown;
    currency_code?: unknown;
    currency_minor_unit?: unknown;
    price_range?: { min_amount?: unknown; max_amount?: unknown } | null;
  };
  images?: { src?: unknown }[];
  categories?: { name?: unknown; slug?: unknown }[];
  attributes?: { name?: unknown; terms?: { name?: unknown }[] }[];
  dimensions?: { length?: unknown; width?: unknown; height?: unknown };
}

const str = (v: unknown) => (typeof v === "string" ? v : "");
const text = (v: unknown) => decodeEntities(str(v)).replace(/\s+/g, " ").trim();

/** Montos de la API vienen en la unidad menor ("109990" con 0 decimales en CLP). */
function amount(value: unknown, minorUnit: unknown): number | null {
  const digits = Number.parseInt(str(value), 10);
  const unit = typeof minorUnit === "number" ? minorUnit : 0;
  if (!Number.isFinite(digits) || digits <= 0) return null;
  return Math.round(digits / 10 ** unit);
}

/** «Alto 50 · Ancho 60 · Largo 80» (cm) desde las medidas de la ficha. */
function wooDimensions(d: WooProduct["dimensions"]): string | null {
  const parts = [
    ["Alto", d?.height],
    ["Ancho", d?.width],
    ["Largo", d?.length],
  ]
    .map(([label, value]) => [label, str(value).trim()] as const)
    .filter(([, value]) => value !== "")
    .map(([label, value]) => `${String(label)} ${value} cm`);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/**
 * Productos de una página de la API, en la forma común. Deja fuera los que solo
 * están en categorías que no son muebles (`skipCategories`, por slug). Puro.
 */
export function mapWooProducts(
  body: unknown,
  skipCategories: readonly string[] = [],
): ScrapedProductInput[] {
  if (!Array.isArray(body)) return [];
  return (body as WooProduct[]).flatMap((p) => {
    const categories = (p.categories ?? []).map((c) => ({
      name: text(c.name),
      slug: str(c.slug),
    }));
    if (categories.length > 0 && categories.every((c) => skipCategories.includes(c.slug))) {
      return [];
    }
    const prices = p.prices ?? {};
    const min = amount(prices.price_range?.min_amount, prices.currency_minor_unit);
    const max = amount(prices.price_range?.max_amount, prices.currency_minor_unit);
    const price = min ?? amount(prices.price, prices.currency_minor_unit);
    const currency = str(prices.currency_code) || "CLP";
    const description = [stripHtml(str(p.short_description)), stripHtml(str(p.description))]
      .filter(Boolean)
      .join("\n\n");
    const images = (p.images ?? []).map((i) => str(i.src)).filter(Boolean);
    const details = (p.attributes ?? []).flatMap((a) => {
      const label = text(a.name);
      const values = (a.terms ?? []).map((t) => text(t.name)).filter(Boolean);
      return label && values.length > 0 ? [{ label, value: values.join(", ") }] : [];
    });
    return [
      {
        externalId: String(p.id ?? ""),
        url: str(p.permalink),
        name: text(p.name),
        originCategory: categories.map((c) => c.name).filter(Boolean)[0] ?? null,
        sku: text(p.sku) || null,
        // Solo pesos chilenos: otra moneda queda «a cotizar».
        price: currency === "CLP" ? price : null,
        priceNote: min !== null && max !== null && max > min ? "Desde (varias opciones)" : null,
        dimensions: wooDimensions(p.dimensions) ?? parseDimensions(description),
        imageUrl: images[0] ?? null,
        images,
        description: description || null,
        details,
      },
    ];
  });
}

/** Adaptador para una tienda WooCommerce con su API pública de la tienda. */
export function wooCommerceAdapter(
  source: ExternalSource,
  base: string,
  skipCategories: readonly string[] = [],
): Adapter {
  return {
    source,
    async collect(fetcher: Fetcher) {
      const items: ScrapedProductInput[] = [];
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        const body = await fetcher.json(
          `${base}/wp-json/wc/store/v1/products?per_page=${String(PAGE_SIZE)}&page=${String(page)}`,
        );
        const count = Array.isArray(body) ? body.length : 0;
        items.push(...mapWooProducts(body, skipCategories));
        if (count < PAGE_SIZE) break;
      }
      return items;
    },
  };
}
