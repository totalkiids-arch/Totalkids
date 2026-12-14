"use server";

import type { Route } from "next";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getAdminSession } from "@/features/auth";
import { canAccessSection } from "@/features/users";
import { attemptPanel, isPanelFailure } from "@/shared/lib/panel-errors";

import type { FieldErrors, SlideDraft } from "../../application/ports";
import { HOME_CONTENT_TAG, homeAdmin } from "../../container";
import {
  isInternalPath,
  isSlideIllustration,
  isSlideTint,
  SLIDE_LIMITS,
} from "../../domain/home-slide";

/*
 * Mutaciones de la sección Portada. Cada acción comprueba el rol (una acción
 * se puede invocar sin pasar por la pantalla; la API vuelve a autorizar),
 * valida con zod y delega en el puerto (la API). Cada cambio invalida la caché
 * de la portada para que se vea de inmediato.
 */

const PATH = "/admin/portada";
const FORBIDDEN = "Tu rol no puede modificar la portada. Ingresa como Administrador.";
const UNREADABLE = "No pudimos leer el formulario. Recarga la página.";
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const IMAGE_MAX_BYTES = 2 * 1024 * 1024;

async function canEdit() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/ingresar");
  return canAccessSection(session.role, "portada");
}

function refreshStore() {
  updateTag(HOME_CONTENT_TAG);
  revalidatePath("/");
  revalidatePath(PATH);
}

const back = (notice: string, id?: string) =>
  `${PATH}?aviso=${notice}${id ? `#diapositiva-${id}` : ""}` as Route;

// ── Diapositiva ──────────────────────────────────────────────────────────────

export interface SlideFormValues {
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

export interface SlideFormState {
  values: SlideFormValues;
  errors: FieldErrors;
  saved: boolean;
}

const text = (max: number) => z.string().max(max * 4);

const SlideForm = z.object({
  id: z.string().max(40),
  eyebrow: text(SLIDE_LIMITS.eyebrow),
  title: text(SLIDE_LIMITS.title),
  highlight: text(SLIDE_LIMITS.highlight),
  body: text(SLIDE_LIMITS.body),
  primaryLabel: text(SLIDE_LIMITS.label),
  primaryHref: text(SLIDE_LIMITS.href),
  secondaryLabel: text(SLIDE_LIMITS.label),
  secondaryHref: text(SLIDE_LIMITS.href),
  bubble: text(SLIDE_LIMITS.bubble),
  tint: z.string().max(20),
  illustration: z.string().max(20),
  order: z.string().max(10),
});

const squash = (v: string) => v.replace(/\s+/g, " ").trim();

/** Mismas reglas que la API, con mensajes por campo antes de llamar. */
function toDraft(values: SlideFormValues): { draft: SlideDraft } | { errors: FieldErrors } {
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
  const eyebrow = need("eyebrow", "la etiqueta superior", SLIDE_LIMITS.eyebrow);
  const title = need("title", "el título", SLIDE_LIMITS.title);
  const highlight = need("highlight", "el texto destacado", SLIDE_LIMITS.highlight);
  const body = need("body", "el texto de la diapositiva", SLIDE_LIMITS.body);
  const primaryLabel = need("primaryLabel", "el texto del botón", SLIDE_LIMITS.label);
  const primaryHref = values.primaryHref.trim();
  if (!isInternalPath(primaryHref)) {
    errors.primaryHref = "Escribe una página de la tienda que empiece con «/», p. ej. /catalogo.";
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

/** Crea (sin id) o guarda una diapositiva. */
export async function saveSlideAction(
  previous: SlideFormState,
  formData: FormData,
): Promise<SlideFormState> {
  if (!(await canEdit())) return { ...previous, errors: { form: FORBIDDEN }, saved: false };
  const parsed = SlideForm.safeParse({
    id: formData.get("id") ?? "",
    eyebrow: formData.get("eyebrow") ?? "",
    title: formData.get("title") ?? "",
    highlight: formData.get("highlight") ?? "",
    body: formData.get("body") ?? "",
    primaryLabel: formData.get("primaryLabel") ?? "",
    primaryHref: formData.get("primaryHref") ?? "",
    secondaryLabel: formData.get("secondaryLabel") ?? "",
    secondaryHref: formData.get("secondaryHref") ?? "",
    bubble: formData.get("bubble") ?? "",
    tint: formData.get("tint") ?? "",
    illustration: formData.get("illustration") ?? "",
    order: formData.get("order") ?? "",
  });
  if (!parsed.success) return { ...previous, errors: { form: UNREADABLE }, saved: false };
  const { id, ...rest } = parsed.data;
  const values: SlideFormValues = { ...rest, active: formData.get("active") === "1" };

  const checked = toDraft(values);
  if ("errors" in checked) return { values, errors: checked.errors, saved: false };

  const result = await attemptPanel(() => homeAdmin.save(id || null, checked.draft));
  if (isPanelFailure(result)) return { values, errors: { form: result.failed }, saved: false };
  if (!result.ok) return { values, errors: result.errors, saved: false };
  refreshStore();
  if (!id) redirect(back("creada", result.slide.id));
  return { values, errors: {}, saved: true };
}

const IdForm = z.object({ id: z.string().min(1).max(40) });

/** Muestra u oculta una diapositiva (formulario: id, active=1|0). */
export async function toggleSlideAction(formData: FormData) {
  if (!(await canEdit())) redirect(back("sin-permiso"));
  const parsed = IdForm.safeParse({ id: formData.get("id") });
  if (!parsed.success) redirect(back("error"));
  const active = formData.get("active") === "1";
  const result = await attemptPanel(() => homeAdmin.setActive(parsed.data.id, active));
  if (isPanelFailure(result) || !result.ok) redirect(back("error", parsed.data.id));
  refreshStore();
  redirect(back(active ? "visible" : "oculta", parsed.data.id));
}

/** Elimina una diapositiva (y su foto). */
export async function deleteSlideAction(formData: FormData) {
  if (!(await canEdit())) redirect(back("sin-permiso"));
  const parsed = IdForm.safeParse({ id: formData.get("id") });
  if (!parsed.success) redirect(back("error"));
  const result = await attemptPanel(() => homeAdmin.remove(parsed.data.id));
  if (isPanelFailure(result) || result !== null) redirect(back("error"));
  refreshStore();
  redirect(back("eliminada"));
}

// ── Foto ─────────────────────────────────────────────────────────────────────

export interface SlideImageState {
  errors: FieldErrors;
  alt: string;
}

/** Pone o reemplaza la foto de una diapositiva (archivo + descripción). */
export async function saveSlideImageAction(
  previous: SlideImageState,
  formData: FormData,
): Promise<SlideImageState> {
  if (!(await canEdit())) return { ...previous, errors: { form: FORBIDDEN } };
  const parsed = IdForm.safeParse({ id: formData.get("id") });
  const alt = squash(String(formData.get("alt") ?? ""));
  const file = formData.get("file");
  if (!parsed.success) return { alt, errors: { form: UNREADABLE } };
  const errors: FieldErrors = {};
  if (!(file instanceof File) || file.size === 0) errors.file = "Elige una foto JPG, PNG o WebP.";
  else if (!IMAGE_TYPES.includes(file.type))
    errors.file = "Formato no permitido: usa JPG, PNG o WebP.";
  else if (file.size > IMAGE_MAX_BYTES)
    errors.file = "La foto pesa más de 2 MB. Usa una más liviana.";
  if (alt === "") errors.alt = "Describe la foto para quien no puede verla.";
  else if (alt.length > SLIDE_LIMITS.alt) {
    errors.alt = `Usa hasta ${String(SLIDE_LIMITS.alt)} caracteres.`;
  }
  if (Object.keys(errors).length > 0 || !(file instanceof File)) return { alt, errors };

  const result = await attemptPanel(() => homeAdmin.setImage(parsed.data.id, file, alt));
  if (isPanelFailure(result)) return { alt, errors: { form: result.failed } };
  if (!result.ok) return { alt, errors: result.errors };
  refreshStore();
  redirect(back("foto-guardada", parsed.data.id));
}

/** Quita la foto: vuelve el animalito. */
export async function removeSlideImageAction(formData: FormData) {
  if (!(await canEdit())) redirect(back("sin-permiso"));
  const parsed = IdForm.safeParse({ id: formData.get("id") });
  if (!parsed.success) redirect(back("error"));
  const result = await attemptPanel(() => homeAdmin.removeImage(parsed.data.id));
  if (isPanelFailure(result) || !result.ok) redirect(back("error", parsed.data.id));
  refreshStore();
  redirect(back("foto-quitada", parsed.data.id));
}

// ── Mapa del taller ──────────────────────────────────────────────────────────

/** Muestra u oculta «Visítanos en nuestro taller» (formulario: mapa=mostrar|ocultar). */
export async function setWorkshopMapAction(formData: FormData) {
  if (!(await canEdit())) redirect(back("sin-permiso"));
  const value = formData.get("mapa");
  if (value !== "mostrar" && value !== "ocultar") redirect(back("error"));
  const result = await attemptPanel(() => homeAdmin.setShowWorkshopMap(value === "mostrar"));
  if (isPanelFailure(result)) redirect(back("error"));
  refreshStore();
  redirect(back(result ? "mapa-visible" : "mapa-oculto"));
}
