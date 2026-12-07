import { z } from "zod";

import type { ExternalSource } from "../../generated/prisma/enums.js";

/**
 * Catálogo externo: los sitios de muebles infantiles que se revisan (los
 * institucionales de Línea JUNJI y los de hogar) y la forma común en que cada
 * adaptador entrega un mueble. Solo datos públicos del producto, como
 * referencia interna del panel: nada de esto se muestra en la tienda.
 */

export const EXTERNAL_SOURCES = [
  "montessori_kids",
  "clic_innova",
  "mobiland",
  "bracace",
  "monchy",
  "crella",
  "moos",
  "kids_space",
] as const;

export const SOURCE_INFO: Record<ExternalSource, { label: string; domain: string }> = {
  montessori_kids: { label: "Montessori Kids Chile", domain: "montessorikidschile.cl" },
  clic_innova: { label: "Clic Innova", domain: "clicinnova.cl" },
  mobiland: { label: "Mobiland", domain: "mobiland.cl" },
  bracace: { label: "Bracace", domain: "bracace.cl" },
  monchy: { label: "Monchy", domain: "monchy.cl" },
  crella: { label: "Crella Estudio", domain: "crella.cl" },
  moos: { label: "Moos Deco", domain: "moos.cl" },
  kids_space: { label: "Kids Space", domain: "kidsspace.cl" },
};

/** Tope de fotos y de detalles que se guardan por mueble. */
export const MAX_IMAGES = 12;
export const MAX_DETAILS = 20;
export const DESCRIPTION_MAX = 5000;

/** ¿La URL es https y del sitio de origen (o un subdominio, como www. o su CDN)? */
export function isFromSource(url: string, source: ExternalSource): boolean {
  try {
    const { protocol, hostname } = new URL(url);
    const domain = SOURCE_INFO[source].domain;
    return protocol === "https:" && (hostname === domain || hostname.endsWith(`.${domain}`));
  } catch {
    return false;
  }
}

/** ¿La URL es https? (la foto puede estar en el CDN de la plataforma, p. ej. cdn.shopify.com). */
function isHttps(url: string): boolean {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

/** Texto de un sitio ajeno: sin espacios de más y recortado al largo de la columna. */
const text = (max: number) =>
  z
    .string()
    .transform((v) => v.replace(/\s+/g, " ").trim().slice(0, max))
    .pipe(z.string());

/** Texto largo con párrafos: conserva los saltos de línea (uno en blanco entre párrafos). */
const optionalLongText = (max: number) =>
  z
    .string()
    .nullish()
    .transform((v) => {
      const clean = (v ?? "")
        .replace(/[ \t]+/g, " ")
        .replace(/ *\n */g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
        .slice(0, max)
        .trim();
      return clean === "" ? null : clean;
    });

const optionalText = (max: number) =>
  z
    .string()
    .nullish()
    .transform((v) => {
      const clean = (v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
      return clean === "" ? null : clean;
    });

/** Lo que entrega un adaptador por cada mueble encontrado. */
export const scrapedProductSchema = z.object({
  externalId: text(160).pipe(z.string().min(1)),
  url: z.string().max(500),
  name: text(200).pipe(z.string().min(1)),
  originCategory: optionalText(120),
  sku: optionalText(80),
  /** CLP entero; null = a cotizar. */
  price: z.number().int().positive().max(100_000_000).nullable(),
  currency: z.literal("CLP").default("CLP"),
  priceNote: optionalText(120),
  dimensions: optionalText(200),
  materials: optionalText(200),
  imageUrl: z.string().max(500).nullish(),
  /** Todas las fotos, en orden (la primera es la principal si no viene imageUrl). */
  images: z.array(z.string().max(500)).max(50).default([]),
  description: optionalLongText(DESCRIPTION_MAX),
  /** Atributos u opciones del sitio («Color: Blanco, Natural»). */
  details: z
    .array(z.object({ label: text(80), value: text(300) }))
    .max(50)
    .default([])
    .transform((list) =>
      list.filter((d) => d.label !== "" && d.value !== "").slice(0, MAX_DETAILS),
    ),
});

export type ScrapedProductInput = z.input<typeof scrapedProductSchema>;
export type ScrapedProduct = z.output<typeof scrapedProductSchema> & { imageUrl: string | null };

/**
 * Valida y limpia lo que trajo un adaptador. Descarta lo que no sirve (sin
 * nombre, enlace de otro sitio, precio raro) en vez de fallar toda la revisión,
 * y deja fuera repetidos. La foto se enlaza solo si es https.
 */
export function cleanScraped(
  source: ExternalSource,
  items: readonly unknown[],
): { products: ScrapedProduct[]; rejected: number } {
  const products = new Map<string, ScrapedProduct>();
  let rejected = 0;
  for (const item of items) {
    const parsed = scrapedProductSchema.safeParse(item);
    if (!parsed.success || !isFromSource(parsed.data.url, source)) {
      rejected += 1;
      continue;
    }
    const images = [
      ...new Set([parsed.data.imageUrl ?? "", ...parsed.data.images].filter(isHttps)),
    ].slice(0, MAX_IMAGES);
    products.set(parsed.data.externalId, {
      ...parsed.data,
      images,
      imageUrl: images[0] ?? null,
    });
  }
  return { products: [...products.values()], rejected };
}
