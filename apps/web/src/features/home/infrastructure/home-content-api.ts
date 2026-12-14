import { z } from "zod";

import { unavailableError } from "@/shared/lib/panel-errors";

import {
  isInternalPath,
  SLIDE_ILLUSTRATIONS,
  SLIDE_TINTS,
  type HomeContent,
  type HomeSlide,
} from "../domain/home-slide";

/*
 * Traducción de GET /home-content y /admin/home-slides (apps/api/openapi.yaml).
 * Puro (sin server-only ni Next.js) para poder probarlo.
 */

const nullableInt = z.number().int().nullable();

const ApiSlide = z.object({
  id: z.string(),
  sortOrder: z.number().int(),
  active: z.boolean(),
  eyebrow: z.string(),
  title: z.string(),
  highlight: z.string(),
  body: z.string(),
  primaryLabel: z.string(),
  primaryHref: z.string(),
  secondaryLabel: z.string().nullable(),
  secondaryHref: z.string().nullable(),
  bubble: z.string().nullable(),
  tint: z.enum(SLIDE_TINTS).catch("amarillo"),
  illustration: z.enum(SLIDE_ILLUSTRATIONS).nullable().catch(null),
  image: z
    .object({ url: z.string(), alt: z.string(), width: nullableInt, height: nullableInt })
    .nullable(),
});

/** Las fotos guardadas por la API se sirven en la tienda por /uploads (mismo dominio). */
export function uploadSrc(url: string, apiUrl: string): string {
  const prefix = `${apiUrl}/uploads/`;
  return url.startsWith(prefix) ? `/uploads/${url.slice(prefix.length)}` : url;
}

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
    primaryHref: isInternalPath(s.primaryHref) ? s.primaryHref : "/catalogo",
    ...secondary,
    bubble: s.bubble,
    tint: s.tint,
    illustration: s.illustration,
    image: s.image
      ? {
          src: uploadSrc(s.image.url, apiUrl),
          alt: s.image.alt,
          width: s.image.width,
          height: s.image.height,
        }
      : null,
  };
}

const ApiHome = z.object({ slides: z.array(ApiSlide), showWorkshopMap: z.boolean() });

/** Tienda: null si la respuesta no se entiende (se usan las diapositivas por defecto). */
export function toHomeContent(body: unknown, apiUrl: string): HomeContent | null {
  const parsed = ApiHome.safeParse(body);
  if (!parsed.success) return null;
  return {
    slides: parsed.data.slides.map((s) => toSlide(s, apiUrl)),
    showWorkshopMap: parsed.data.showWorkshopMap,
  };
}

const ApiAdminHome = z.object({ items: z.array(ApiSlide), showWorkshopMap: z.boolean() });

/** Panel: un cuerpo inesperado cuenta como API no disponible. */
export function toAdminHome(body: unknown, apiUrl: string): HomeContent {
  const parsed = ApiAdminHome.safeParse(body);
  if (!parsed.success) throw unavailableError(parsed.error);
  return {
    slides: parsed.data.items.map((s) => toSlide(s, apiUrl)),
    showWorkshopMap: parsed.data.showWorkshopMap,
  };
}
