/**
 * Ficha de producto: fotos, variantes, extras y las reglas de compra (RF-03, RF-04).
 * Dominio puro. Los precios son CLP enteros; null mientras no estén definidos.
 */
import { isColorOption } from "./color-swatch";
import type { ProductImage, ProductSummary } from "./product";

/** Unidades máximas por línea que se pueden agregar desde la ficha. */
export const MAX_QUANTITY_PER_LINE = 9;

/** Desde cuántas unidades disponibles se avisa "últimas unidades". */
export const LOW_STOCK_THRESHOLD = 3;

/**
 * Combinación comprable con su SKU, precio y stock. Un producto sin variantes
 * tiene una sola, con `option` null; con variantes, `option` es su nombre
 * ("1 plaza", "Azul") y `ProductDetail.optionName` dice qué se elige.
 */
export interface ProductVariant {
  sku: string;
  option: string | null;
  price: number | null;
  /** Precio anterior, solo si la variante está en oferta. */
  compareAtPrice: number | null;
  /** Stock disponible = físico − reservado (RN-03). */
  available: number;
  /** Color CSS de la muestra si la opción es un color reconocido; null si no. */
  swatch: string | null;
}

/** Servicio o personalización que se suma a la línea (RF-04). */
export interface ProductExtra {
  id: string;
  label: string;
  price: number | null;
  /** Si existe, el extra pide un texto (p. ej. el nombre del niño). */
  personalization: { label: string; hint: string; maxLength: number } | null;
}

export interface ProductMeasure {
  label: string;
  value: string;
}

export interface ProductDetail extends ProductSummary {
  /** Todas las fotos, la principal primero. */
  images: readonly ProductImage[];
  /** Párrafos de la pestaña Descripción. */
  description: readonly string[];
  /** Ficha técnica: material, terminación, incluye… */
  specs: readonly ProductMeasure[];
  dimensions: readonly ProductMeasure[];
  /** Pasos de la pestaña Armado y cuidado. */
  care: readonly string[];
  /** Pestaña Cómo aprende jugando; vacía = no se muestra. */
  learning: readonly { title: string; text: string }[];
  /** Frase de Tito en la descripción. */
  mascotQuote: string | null;
  /** Qué se elige entre variantes ("Tamaño", "Color"); null si hay una sola. */
  optionName: string | null;
  /** Sellado con cera de abeja (lo marca el panel): sello en la foto y explicación. */
  beeswaxFinish: boolean;
  variants: readonly ProductVariant[];
  extras: readonly ProductExtra[];
  /** Plazo para mostrar ("3 a 5 días hábiles"); null = pendiente. */
  leadTime: string | null;
  warrantyMonths: number | null;
  /** Atributo destacado junto a plazo y garantía. */
  highlight: string;
}

export function findVariant(
  detail: Pick<ProductDetail, "variants">,
  option: string | null,
): ProductVariant | null {
  return detail.variants.find((v) => v.option === option) ?? null;
}

/** Posición de la primera foto propia de la variante (p. ej. la mesa en azul); -1 si no tiene. */
export function variantPhotoIndex(images: readonly ProductImage[], sku: string | null): number {
  if (sku === null) return -1;
  return images.findIndex((image) => image.variantSku === sku);
}

/**
 * Fotos que muestra la galería para la variante elegida: solo las suyas; si no
 * tiene, solo las generales (las del producto, sin variante). Así no se mezclan
 * las fotos de un color con las de otro. Si tampoco hay generales, todas.
 */
export function galleryPhotos(
  images: readonly ProductImage[],
  sku: string | null,
): readonly ProductImage[] {
  const own = sku === null ? [] : images.filter((image) => image.variantSku === sku);
  if (own.length > 0) return own;
  const general = images.filter((image) => !image.variantSku);
  return general.length > 0 ? general : images;
}

/**
 * Cómo pintar una foto con el color de la variante elegida. Solo se pinta si
 * la foto tiene zona marcada, la variante tiene color reconocido, la foto es
 * general (no la foto real de otra variante) y la variante no tiene foto propia:
 * si existe la foto real del color, se muestra esa en vez de pintar.
 */
export function photoTint(
  images: readonly ProductImage[],
  photo: ProductImage | null,
  variant: Pick<ProductVariant, "sku" | "swatch"> | null,
): { color: string; maskSrc: string } | null {
  if (!photo?.maskSrc || !variant?.swatch || photo.variantSku) return null;
  if (variantPhotoIndex(images, variant.sku) >= 0) return null;
  return { color: variant.swatch, maskSrc: photo.maskSrc };
}

/** Nota bajo la foto cuando se elige color pero la foto no se puede pintar. */
export const REFERENCE_PHOTO_NOTE = "Imagen referencial en color Blanco";

/**
 * Producto que se elige por color cuya foto general no tiene zona marcada: no
 * se pinta y se avisa que la foto muestra el color Blanco (la melamina base).
 * La foto propia de una variante o una foto con zona no llevan esta nota.
 */
export function referencePhotoNote(
  optionName: string | null,
  photo: ProductImage | null,
): string | null {
  if (!isColorOption(optionName) || !photo || photo.maskSrc || photo.variantSku) return null;
  return REFERENCE_PHOTO_NOTE;
}

/** Las variantes tienen precios distintos (p. ej. blanco más barato que otro color). */
export function pricesVary(detail: Pick<ProductDetail, "variants">): boolean {
  const prices = detail.variants.flatMap((v) => (v.price === null ? [] : [v.price]));
  return new Set(prices).size > 1;
}

/** Opción más barata cuando los precios varían, para marcarla "Opción económica"; si no, null. */
export function cheapestOption(detail: Pick<ProductDetail, "variants">): string | null {
  if (!pricesVary(detail)) return null;
  let cheapest: ProductVariant | null = null;
  for (const v of detail.variants) {
    if (v.price !== null && (cheapest?.price == null || v.price < cheapest.price)) cheapest = v;
  }
  return cheapest?.option ?? null;
}

/** Opción inicial: la primera variante con stock; si no hay, la primera. */
export function initialOption(detail: Pick<ProductDetail, "variants">): string | null {
  const first = detail.variants.find((v) => v.available > 0) ?? detail.variants[0];
  if (!first) throw new Error("El producto no tiene variantes");
  return first.option;
}

/**
 * Disponibilidad para mostrar. Todo se fabrica a pedido: sin unidades
 * terminadas el producto igual se puede comprar, como reserva.
 */
export type StockStatus =
  { kind: "in-stock" } | { kind: "low"; units: number } | { kind: "made-to-order" };

export function stockStatus(variant: Pick<ProductVariant, "available">): StockStatus {
  if (variant.available <= 0) return { kind: "made-to-order" };
  if (variant.available <= LOW_STOCK_THRESHOLD) return { kind: "low", units: variant.available };
  return { kind: "in-stock" };
}

/** La cantidad pedida supera las unidades terminadas: se fabrica a pedido. */
export function isMadeToOrder(variant: Pick<ProductVariant, "available">, quantity = 1): boolean {
  return variant.available < quantity;
}

/** Tope del selector de cantidad. Lo que falte en stock se fabrica a pedido. */
export function maxQuantity(): number {
  return MAX_QUANTITY_PER_LINE;
}

export function clampQuantity(quantity: number): number {
  return Math.min(Math.max(Math.trunc(quantity) || 1, 1), MAX_QUANTITY_PER_LINE);
}

/** Porcentaje de descuento redondeado; null si falta alguno de los precios. */
export function discountPercent(
  price: number | null,
  compareAtPrice: number | null,
): number | null {
  if (price === null || compareAtPrice === null || compareAtPrice <= price) return null;
  return Math.round((1 - price / compareAtPrice) * 100);
}

/**
 * Total de la línea: (precio de la variante + extras) × cantidad.
 * null si algún precio involucrado todavía no está definido.
 */
export function lineTotal(
  variant: Pick<ProductVariant, "price">,
  extras: readonly Pick<ProductExtra, "price">[],
  quantity: number,
): number | null {
  if (variant.price === null || extras.some((e) => e.price === null)) return null;
  const unit = extras.reduce((sum, e) => sum + (e.price ?? 0), variant.price);
  return unit * quantity;
}

/** Valida el texto de un extra personalizable. Devuelve el mensaje de error o null. */
export function validatePersonalization(
  extra: Pick<ProductExtra, "personalization">,
  text: string,
): string | null {
  if (!extra.personalization) return null;
  const value = text.trim();
  if (value === "") return `Escribe el ${extra.personalization.label.toLowerCase()}.`;
  if (value.length > extra.personalization.maxLength) {
    return `Usa como máximo ${extra.personalization.maxLength} caracteres.`;
  }
  return null;
}
