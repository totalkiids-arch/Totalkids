import { z } from "zod";

import { unavailableError } from "@/shared/lib/panel-errors";

import type { ProductOption } from "../application/ports";
import type { ClientLogo } from "../domain/client-logo";
import {
  isInternalPath,
  SLIDE_ILLUSTRATIONS,
  SLIDE_TINTS,
  type AdminHomeContent,
  type HomeContent,
  type HomeSlide,
} from "../domain/home-slide";

/*
 * Traducción de GET /home-content y /admin/home-slides (apps/api/openapi.yaml).
 * Puro (sin server-only ni Next.js) para poder probarlo.
 */

const nullableInt = z.number().int().nullable();

const ApiImage = z
  .object({ url: z.string(), alt: z.string(), width: nullableInt, height: nullableInt })
  .nullable();

const ApiProduct = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  summary: z.string().nullable(),
  price: z.number().int().nullable(),
  compareAtPrice: z.number().int().nullable(),
  priceVaries: z.boolean(),
  onSale: z.boolean(),
  image: ApiImage,
  /** Solo en /admin/home-slides. */
  visible: z.boolean().optional(),
});

const ApiSlide = z.object({
  id: z.string(),
  sortOrder: z.number().int(),
  active: z.boolean(),
  eyebrow: z.string(),
  title: z.string().nullable(),
  highlight: z.string().nullable(),
  body: z.string().nullable(),
  primaryLabel: z.string().nullable(),
  primaryHref: z.string().nullable(),
  secondaryLabel: z.string().nullable(),
  secondaryHref: z.string().nullable(),
  bubble: z.string().nullable(),
  tint: z.enum(SLIDE_TINTS).catch("amarillo"),
  illustration: z.enum(SLIDE_ILLUSTRATIONS).nullable().catch(null),
  image: ApiImage,
  product: ApiProduct.nullable().catch(null),
});

/** Las fotos guardadas por la API se sirven en la tienda por /uploads (mismo dominio). */
export function uploadSrc(url: string, apiUrl: string): string {
  const prefix = `${apiUrl}/uploads/`;
  return url.startsWith(prefix) ? `/uploads/${url.slice(prefix.length)}` : url;
}

const toImage = (image: z.infer<typeof ApiImage>, apiUrl: string) =>
  image
    ? {
        src: uploadSrc(image.url, apiUrl),
        alt: image.alt,
        width: image.width,
        height: image.height,
      }
    : null;

function toSlide(s: z.infer<typeof ApiSlide>, apiUrl: string): HomeSlide {
  // Un destino que no sea interno no se publica: el botón vuelve al catálogo.
  const secondary =
    s.secondaryLabel && s.secondaryHref && isInternalPath(s.secondaryHref)
      ? { secondaryLabel: s.secondaryLabel, secondaryHref: s.secondaryHref }
      : { secondaryLabel: null, secondaryHref: null };
  return {
    id: s.id,
    sortOrder: s.sortOrder,
    active: s.active,
    eyebrow: s.eyebrow,
    title: s.title,
    highlight: s.highlight,
    body: s.body,
    primaryLabel: s.primaryLabel,
    primaryHref:
      s.primaryHref === null ? null : isInternalPath(s.primaryHref) ? s.primaryHref : "/catalogo",
    ...secondary,
    bubble: s.bubble,
    tint: s.tint,
    illustration: s.illustration,
    image: toImage(s.image, apiUrl),
    product: s.product
      ? {
          id: s.product.id,
          slug: s.product.slug,
          name: s.product.name,
          summary: s.product.summary,
          price: s.product.price,
          compareAtPrice: s.product.compareAtPrice,
          priceVaries: s.product.priceVaries,
          onSale: s.product.onSale,
          image: toImage(s.product.image, apiUrl),
          visible: s.product.visible ?? true,
        }
      : null,
  };
}

const ApiClient = z.object({
  id: z.string(),
  name: z.string(),
  sortOrder: z.number().int(),
  active: z.boolean(),
  image: z.object({ url: z.string(), width: nullableInt, height: nullableInt }),
});

function toClient(c: z.infer<typeof ApiClient>, apiUrl: string): ClientLogo {
  return {
    id: c.id,
    name: c.name,
    sortOrder: c.sortOrder,
    active: c.active,
    image: { src: uploadSrc(c.image.url, apiUrl), width: c.image.width, height: c.image.height },
  };
}

/** Logos de clientes; uno que no se entiende se omite sin tumbar el resto. */
function toClients(items: unknown[], apiUrl: string): ClientLogo[] {
  return items.flatMap((item) => {
    const parsed = ApiClient.safeParse(item);
    return parsed.success ? [toClient(parsed.data, apiUrl)] : [];
  });
}

const ApiHome = z.object({
  slides: z.array(ApiSlide),
  showWorkshopMap: z.boolean(),
  clients: z.array(z.unknown()).optional(),
});

/** Tienda: null si la respuesta no se entiende (se usan las diapositivas por defecto). */
export function toHomeContent(body: unknown, apiUrl: string): HomeContent | null {
  const parsed = ApiHome.safeParse(body);
  if (!parsed.success) return null;
  return {
    slides: parsed.data.slides.map((s) => toSlide(s, apiUrl)),
    showWorkshopMap: parsed.data.showWorkshopMap,
    clients: parsed.data.clients ? toClients(parsed.data.clients, apiUrl) : null,
  };
}

/** Panel: GET /admin/client-logos; un cuerpo inesperado cuenta como API no disponible. */
export function toAdminClients(body: unknown, apiUrl: string): ClientLogo[] {
  const parsed = z.object({ items: z.array(ApiClient) }).safeParse(body);
  if (!parsed.success) throw unavailableError(parsed.error);
  return parsed.data.items.map((c) => toClient(c, apiUrl));
}

const ApiAdminHome = z.object({ items: z.array(ApiSlide), showWorkshopMap: z.boolean() });

/** Panel: un cuerpo inesperado cuenta como API no disponible. */
export function toAdminHome(body: unknown, apiUrl: string): AdminHomeContent {
  const parsed = ApiAdminHome.safeParse(body);
  if (!parsed.success) throw unavailableError(parsed.error);
  return {
    slides: parsed.data.items.map((s) => toSlide(s, apiUrl)),
    showWorkshopMap: parsed.data.showWorkshopMap,
  };
}

const ApiProductOption = z.object({
  id: z.string(),
  name: z.string(),
  status: z.string(),
  price: z.number().int().nullable(),
  category: z.object({ name: z.string() }),
});

/** Resultado de GET /admin/products para el buscador de la Portada. */
export function toProductOptions(body: unknown): ProductOption[] {
  const parsed = z.object({ items: z.array(ApiProductOption) }).safeParse(body);
  if (!parsed.success) throw unavailableError(parsed.error);
  return parsed.data.items.map((p) => ({
    id: p.id,
    name: p.name,
    categoryName: p.category.name,
    price: p.price,
    published: p.status === "active",
  }));
}
