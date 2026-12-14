import type { FieldErrors, SlideDraft } from "../../application/ports";
import {
  isInternalPath,
  isSlideIllustration,
  isSlideTint,
  SLIDE_LIMITS,
} from "../../domain/home-slide";

/*
 * Formulario de una diapositiva → borrador para la API. Puro (sin "use server")
 * para poder probarlo; lo usa la acción saveSlideAction.
 */

export interface SlideFormValues {
  /** Producto vinculado; "" = diapositiva de eslogan. */
  productId: string;
  eyebrow: string;
  title: string;
  highlight: string;
  body: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  bubble: string;
  tint: string;
  illustration: string;
  order: string;
  active: boolean;
}

export const squash = (v: string) => v.replace(/\s+/g, " ").trim();

/** Mismas reglas que la API, con mensajes por campo antes de llamar. */
export function toDraft(values: SlideFormValues): { draft: SlideDraft } | { errors: FieldErrors } {
  const errors: FieldErrors = {};
  const need = (key: keyof SlideFormValues, label: string, max: number) => {
    const value = squash(String(values[key]));
    if (value === "") errors[key] = `Escribe ${label}.`;
    else if (value.length > max) errors[key] = `Usa hasta ${String(max)} caracteres.`;
    return value;
  };
  const optional = (key: keyof SlideFormValues, max: number) => {
    const value = squash(String(values[key]));
    if (value.length > max) errors[key] = `Usa hasta ${String(max)} caracteres.`;
    return value === "" ? null : value;
  };
  const productId = values.productId.trim() || null;
  // Con producto, los textos vacíos usan los del producto.
  const text = (key: "title" | "body" | "primaryLabel", label: string, max: number) =>
    productId ? optional(key, max) : need(key, label, max);
  const eyebrow = need("eyebrow", "la etiqueta superior", SLIDE_LIMITS.eyebrow);
  const title = text("title", "el título", SLIDE_LIMITS.title);
  // Con producto, la tarjeta inclinada muestra el precio y el botón va a la ficha.
  const highlight = productId
    ? null
    : need("highlight", "el texto destacado", SLIDE_LIMITS.highlight);
  const body = text("body", "el texto de la diapositiva", SLIDE_LIMITS.body);
  const primaryLabel = text("primaryLabel", "el texto del botón", SLIDE_LIMITS.label);
  let primaryHref: string | null = null;
  if (!productId) {
    primaryHref = values.primaryHref.trim();
    if (!isInternalPath(primaryHref)) {
      errors.primaryHref = "Escribe una página de la tienda que empiece con «/», p. ej. /catalogo.";
    }
  }
  const secondaryLabel = optional("secondaryLabel", SLIDE_LIMITS.label);
  const secondaryHref = values.secondaryHref.trim() || null;
  if (secondaryHref !== null && !isInternalPath(secondaryHref)) {
    errors.secondaryHref = "Escribe una página de la tienda que empiece con «/».";
  } else if (secondaryLabel !== null && secondaryHref === null) {
    errors.secondaryHref = "Escribe el destino del segundo botón o borra su texto.";
  } else if (secondaryLabel === null && secondaryHref !== null) {
    errors.secondaryLabel = "Escribe el texto del segundo botón o borra su destino.";
  }
  const bubble = optional("bubble", SLIDE_LIMITS.bubble);
  const order = Number(values.order.trim());
  if (!Number.isInteger(order) || order < 1 || order > 99) {
    errors.order = "El orden debe ser un número entero de 1 a 99.";
  }
  if (!isSlideTint(values.tint)) errors.tint = "Elige un color de fondo de la lista.";
  if (values.illustration !== "" && !isSlideIllustration(values.illustration)) {
    errors.illustration = "Elige un animalito de la lista.";
  }
  if (Object.keys(errors).length > 0) return { errors };
  return {
    draft: {
      productId,
      eyebrow,
      title,
      highlight,
      body,
      primaryLabel,
      primaryHref,
      secondaryLabel,
      secondaryHref,
      bubble,
      tint: values.tint as SlideDraft["tint"],
      illustration: isSlideIllustration(values.illustration) ? values.illustration : null,
      sortOrder: order,
      active: values.active,
    },
  };
}
