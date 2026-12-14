import { z } from "zod";

import { IMAGE_ALT_MAX } from "../admin-catalog/schemas.js";

/**
 * Portada editable (sección «Portada» del panel, solo Administrador): las
 * diapositivas del carrusel y si se muestra el mapa del taller.
 */

export const HOME_SLIDES_MAX = 10;
export const SLIDE_TINTS = ["amarillo", "rojo", "verde", "morado", "azul", "crema"] as const;
export const SLIDE_ILLUSTRATIONS = ["jirafa", "leon", "elefante", "oso", "mono"] as const;
export type SlideTint = (typeof SLIDE_TINTS)[number];
export type SlideIllustration = (typeof SLIDE_ILLUSTRATIONS)[number];

export const SLIDE_LIMITS = {
  eyebrow: 60,
  title: 60,
  highlight: 40,
  body: 300,
  label: 40,
  href: 200,
  bubble: 80,
} as const;
export const SLIDE_ORDER_MAX = 99;

/** Diapositivas de producto visibles a la vez. */
export const PRODUCT_SLIDES_MAX = 3;

/** Textos que una diapositiva de eslogan necesita y una de producto puede dejar vacíos. */
export const SLOGAN_TEXTS = {
  title: "Escribe el título.",
  highlight: "Escribe el texto destacado.",
  body: "Escribe el texto de la diapositiva.",
  primaryLabel: "Escribe el texto del botón principal.",
  primaryHref: "Escribe el destino, por ejemplo /catalogo.",
} as const;
export type SloganText = keyof typeof SLOGAN_TEXTS;

const squash = (text: string) => text.replace(/\s+/g, " ").trim();

const required = (field: string, max: number) =>
  z
    .string(`Escribe ${field}.`)
    .transform(squash)
    .pipe(
      z
        .string()
        .min(1, `Escribe ${field}.`)
        .max(max, `Usa hasta ${String(max)} caracteres.`),
    );

/** "" o null = sin valor. */
const optional = (max: number) =>
  z
    .string("Debe ser texto.")
    .nullable()
    .transform((v) => (v === null ? null : squash(v) || null))
    .pipe(
      z
        .string()
        .max(max, `Usa hasta ${String(max)} caracteres.`)
        .nullable(),
    );

/** Ruta interna de la tienda: empieza con «/», sin espacios ni enlaces externos. */
export function isInternalPath(href: string): boolean {
  if (href.length === 0 || href.length > SLIDE_LIMITS.href) return false;
  if (!href.startsWith("/") || href.startsWith("//") || href.includes("\\")) return false;
  // eslint-disable-next-line no-control-regex
  return !/[\s\u0000-\u001f\u007f]/.test(href);
}

export const INTERNAL_HREF_MESSAGE =
  "El destino debe ser una página de la tienda que empiece con «/» (p. ej. /catalogo).";

const href = z
  .string("Escribe el destino, por ejemplo /catalogo.")
  .transform((v) => v.trim())
  .refine(isInternalPath, INTERNAL_HREF_MESSAGE);

const optionalHref = z
  .string()
  .nullable()
  .transform((v) => (v === null ? null : v.trim() || null))
  .refine((v) => v === null || isInternalPath(v), INTERNAL_HREF_MESSAGE);

const slideFields = {
  productId: z.uuid("Elige un producto de la lista.").nullable(),
  eyebrow: required("la etiqueta superior", SLIDE_LIMITS.eyebrow),
  title: required("el título", SLIDE_LIMITS.title),
  highlight: required("el texto destacado", SLIDE_LIMITS.highlight),
  body: required("el texto de la diapositiva", SLIDE_LIMITS.body),
  primaryLabel: required("el texto del botón principal", SLIDE_LIMITS.label),
  primaryHref: href,
  secondaryLabel: optional(SLIDE_LIMITS.label),
  secondaryHref: optionalHref,
  bubble: optional(SLIDE_LIMITS.bubble),
  tint: z.enum(SLIDE_TINTS, "Elige un color de fondo de la lista."),
  illustration: z.enum(SLIDE_ILLUSTRATIONS, "Elige un animalito de la lista.").nullable(),
  sortOrder: z
    .number("El orden debe ser un número.")
    .int("El orden debe ser un número entero.")
    .min(1, `El orden va de 1 a ${String(SLIDE_ORDER_MAX)}.`)
    .max(SLIDE_ORDER_MAX, `El orden va de 1 a ${String(SLIDE_ORDER_MAX)}.`),
  active: z.boolean("Indica si la diapositiva se muestra."),
};

/** Botón secundario: texto y destino van juntos (los dos o ninguno). */
function secondaryPair<T extends { secondaryLabel?: string | null; secondaryHref?: string | null }>(
  value: T,
  ctx: z.RefinementCtx,
) {
  if (value.secondaryLabel === undefined && value.secondaryHref === undefined) return;
  const label = value.secondaryLabel ?? null;
  const target = value.secondaryHref ?? null;
  if (label !== null && target === null) {
    ctx.addIssue({
      code: "custom",
      path: ["secondaryHref"],
      message: "Escribe el destino del botón secundario o borra su texto.",
    });
  }
  if (label === null && target !== null) {
    ctx.addIssue({
      code: "custom",
      path: ["secondaryLabel"],
      message: "Escribe el texto del botón secundario o borra su destino.",
    });
  }
}

/** Sin producto, la diapositiva de eslogan lleva todos sus textos. */
function sloganTexts<T extends { productId: string | null } & Record<SloganText, string | null>>(
  value: T,
  ctx: z.RefinementCtx,
) {
  if (value.productId !== null) return;
  for (const key of Object.keys(SLOGAN_TEXTS) as SloganText[]) {
    if (value[key] === null) {
      ctx.addIssue({ code: "custom", path: [key], message: SLOGAN_TEXTS[key] });
    }
  }
}

export const createSlideBody = z
  .strictObject({
    ...slideFields,
    productId: slideFields.productId.optional().default(null),
    title: slideFields.title.nullable().optional().default(null),
    highlight: slideFields.highlight.nullable().optional().default(null),
    body: slideFields.body.nullable().optional().default(null),
    primaryLabel: slideFields.primaryLabel.nullable().optional().default(null),
    primaryHref: slideFields.primaryHref.nullable().optional().default(null),
    secondaryLabel: slideFields.secondaryLabel.optional().default(null),
    secondaryHref: slideFields.secondaryHref.optional().default(null),
    bubble: slideFields.bubble.optional().default(null),
    tint: slideFields.tint.optional().default("amarillo"),
    illustration: slideFields.illustration.optional().default("jirafa"),
    sortOrder: slideFields.sortOrder.optional(),
    active: slideFields.active.optional().default(true),
  })
  .superRefine(secondaryPair)
  .superRefine(sloganTexts);
export type CreateSlideInput = z.output<typeof createSlideBody>;

export const updateSlideBody = z
  .strictObject({
    productId: slideFields.productId.optional(),
    eyebrow: slideFields.eyebrow.optional(),
    title: slideFields.title.nullable().optional(),
    highlight: slideFields.highlight.nullable().optional(),
    body: slideFields.body.nullable().optional(),
    primaryLabel: slideFields.primaryLabel.nullable().optional(),
    primaryHref: slideFields.primaryHref.nullable().optional(),
    secondaryLabel: slideFields.secondaryLabel.optional(),
    secondaryHref: slideFields.secondaryHref.optional(),
    bubble: slideFields.bubble.optional(),
    tint: slideFields.tint.optional(),
    illustration: slideFields.illustration.optional(),
    sortOrder: slideFields.sortOrder.optional(),
    active: slideFields.active.optional(),
  })
  .refine((body) => Object.keys(body).length > 0, "Envía al menos un campo para modificar.");
export type UpdateSlideInput = z.output<typeof updateSlideBody>;

export const slideParams = z.object({ id: z.uuid("Identificador inválido") });

export const slideImageFields = z.object({
  alt: z
    .string("Describe la foto para quien no puede verla.")
    .transform(squash)
    .pipe(
      z
        .string()
        .min(1, "Describe la foto para quien no puede verla.")
        .max(IMAGE_ALT_MAX, `Usa hasta ${String(IMAGE_ALT_MAX)} caracteres.`),
    ),
});

export const homeSettingsBody = z.strictObject({
  showWorkshopMap: z.boolean("Indica si se muestra el mapa del taller."),
});

// ── Nuestros clientes ────────────────────────────────────────────────────────

export const CLIENT_LOGOS_MAX = 60;
export const CLIENT_NAME_MAX = 120;
export const CLIENT_ORDER_MAX = 999;

const clientName = z
  .string("Escribe el nombre de la institución.")
  .transform(squash)
  .pipe(
    z
      .string()
      .min(1, "Escribe el nombre de la institución.")
      .max(CLIENT_NAME_MAX, `Usa hasta ${String(CLIENT_NAME_MAX)} caracteres.`),
  );

/** Campos de texto del alta (multipart): el nombre, que es también el texto alternativo. */
export const clientFields = z.object({ name: clientName });

export const updateClientBody = z
  .strictObject({
    name: clientName.optional(),
    sortOrder: z
      .number("El orden debe ser un número.")
      .int("El orden debe ser un número entero.")
      .min(1, `El orden va de 1 a ${String(CLIENT_ORDER_MAX)}.`)
      .max(CLIENT_ORDER_MAX, `El orden va de 1 a ${String(CLIENT_ORDER_MAX)}.`)
      .optional(),
    active: z.boolean("Indica si el logo se muestra.").optional(),
  })
  .refine((body) => Object.keys(body).length > 0, "Envía al menos un campo para modificar.");
export type UpdateClientInput = z.output<typeof updateClientBody>;
