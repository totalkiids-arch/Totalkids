"use server";

import type { Route } from "next";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getAdminSession } from "@/features/auth";
import { canAccessSection } from "@/features/users";
import { attemptPanel, isPanelFailure } from "@/shared/lib/panel-errors";

import type { FieldErrors } from "../../application/ports";
import { HOME_CONTENT_TAG, homeAdmin } from "../../container";
import { CLIENT_NAME_MAX, CLIENT_ORDER_MAX } from "../../domain/client-logo";
import { SLIDE_LIMITS } from "../../domain/home-slide";
import { squash, toDraft, type SlideFormValues } from "./slide-draft";

export type { SlideFormValues } from "./slide-draft";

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
  // /nosotros también muestra los logos de «Nuestros clientes».
  revalidatePath("/nosotros");
  revalidatePath(PATH);
}

const back = (notice: string, id?: string) =>
  `${PATH}?aviso=${notice}${id ? `#diapositiva-${id}` : ""}` as Route;

// ── Diapositiva ──────────────────────────────────────────────────────────────

export interface SlideFormState {
  values: SlideFormValues;
  errors: FieldErrors;
  saved: boolean;
}

const text = (max: number) => z.string().max(max * 4);

const SlideForm = z.object({
  id: z.string().max(40),
  productId: z.string().max(40),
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

/** Crea (sin id) o guarda una diapositiva. */
export async function saveSlideAction(
  previous: SlideFormState,
  formData: FormData,
): Promise<SlideFormState> {
  if (!(await canEdit())) return { ...previous, errors: { form: FORBIDDEN }, saved: false };
  const parsed = SlideForm.safeParse({
    id: formData.get("id") ?? "",
    productId: formData.get("productId") ?? "",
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

// ── Nuestros clientes ────────────────────────────────────────────────────────

const backClient = (notice: string, id?: string) =>
  `${PATH}?aviso=${notice}#${id ? `cliente-${id}` : "clientes"}` as Route;

/** Errores del archivo del logo (vacío = sin archivo, permitido si `optional`). */
function logoFileError(file: FormDataEntryValue | null, optional: boolean): string | null {
  if (!(file instanceof File) || file.size === 0) {
    return optional ? null : "Elige el logo en JPG, PNG o WebP.";
  }
  if (!IMAGE_TYPES.includes(file.type)) return "Formato no permitido: usa JPG, PNG o WebP.";
  if (file.size > IMAGE_MAX_BYTES) return "El logo pesa más de 2 MB. Usa uno más liviano.";
  return null;
}

function clientNameError(name: string): string | null {
  if (name === "") return "Escribe el nombre de la institución.";
  if (name.length > CLIENT_NAME_MAX) return `Usa hasta ${String(CLIENT_NAME_MAX)} caracteres.`;
  return null;
}

export interface ClientFormState {
  name: string;
  order: string;
  errors: FieldErrors;
  saved: boolean;
}

/** Agrega un cliente (nombre + logo); queda visible al final del carrusel. */
export async function addClientAction(
  previous: ClientFormState,
  formData: FormData,
): Promise<ClientFormState> {
  if (!(await canEdit())) return { ...previous, errors: { form: FORBIDDEN }, saved: false };
  const name = squash(String(formData.get("name") ?? "")).slice(0, CLIENT_NAME_MAX * 4);
  const file = formData.get("file");
  const errors: FieldErrors = {};
  const nameError = clientNameError(name);
  if (nameError) errors.name = nameError;
  const fileError = logoFileError(file, false);
  if (fileError) errors.file = fileError;
  if (Object.keys(errors).length > 0 || !(file instanceof File)) {
    return { name, order: "", errors, saved: false };
  }
  const result = await attemptPanel(() => homeAdmin.createClient(name, file));
  if (isPanelFailure(result))
    return { name, order: "", errors: { form: result.failed }, saved: false };
  if (!result.ok) return { name, order: "", errors: result.errors, saved: false };
  refreshStore();
  redirect(backClient("cliente-agregado", result.client.id));
}

/** Guarda el nombre y el orden de un cliente y, si viene, reemplaza su logo. */
export async function saveClientAction(
  previous: ClientFormState,
  formData: FormData,
): Promise<ClientFormState> {
  if (!(await canEdit())) return { ...previous, errors: { form: FORBIDDEN }, saved: false };
  const parsed = IdForm.safeParse({ id: formData.get("id") });
  const name = squash(String(formData.get("name") ?? "")).slice(0, CLIENT_NAME_MAX * 4);
  const order = String(formData.get("order") ?? "")
    .trim()
    .slice(0, 10);
  const file = formData.get("file");
  if (!parsed.success) return { name, order, errors: { form: UNREADABLE }, saved: false };

  const errors: FieldErrors = {};
  const nameError = clientNameError(name);
  if (nameError) errors.name = nameError;
  const sortOrder = Number(order);
  if (!/^\d+$/.test(order) || sortOrder < 1 || sortOrder > CLIENT_ORDER_MAX) {
    errors.order = `El orden va de 1 a ${String(CLIENT_ORDER_MAX)}.`;
  }
  const fileError = logoFileError(file, true);
  if (fileError) errors.file = fileError;
  if (Object.keys(errors).length > 0) return { name, order, errors, saved: false };

  const { id } = parsed.data;
  const saved = await attemptPanel(() => homeAdmin.updateClient(id, { name, sortOrder }));
  if (isPanelFailure(saved)) return { name, order, errors: { form: saved.failed }, saved: false };
  if (!saved.ok) return { name, order, errors: saved.errors, saved: false };
  if (file instanceof File && file.size > 0) {
    const logo = await attemptPanel(() => homeAdmin.setClientImage(id, file));
    if (isPanelFailure(logo)) {
      refreshStore();
      return { name, order, errors: { file: logo.failed }, saved: false };
    }
    if (!logo.ok) {
      refreshStore();
      return {
        name,
        order,
        errors: { file: Object.values(logo.errors)[0] ?? UNREADABLE },
        saved: false,
      };
    }
  }
  refreshStore();
  redirect(backClient("cliente-guardado", id));
}

/** Muestra u oculta un cliente (formulario: id, active=1|0). */
export async function toggleClientAction(formData: FormData) {
  if (!(await canEdit())) redirect(backClient("sin-permiso"));
  const parsed = IdForm.safeParse({ id: formData.get("id") });
  if (!parsed.success) redirect(backClient("error"));
  const active = formData.get("active") === "1";
  const result = await attemptPanel(() => homeAdmin.updateClient(parsed.data.id, { active }));
  if (isPanelFailure(result) || !result.ok) redirect(backClient("error", parsed.data.id));
  refreshStore();
  redirect(backClient(active ? "cliente-visible" : "cliente-oculto", parsed.data.id));
}

/** Elimina un cliente y su logo. */
export async function deleteClientAction(formData: FormData) {
  if (!(await canEdit())) redirect(backClient("sin-permiso"));
  const parsed = IdForm.safeParse({ id: formData.get("id") });
  if (!parsed.success) redirect(backClient("error"));
  const result = await attemptPanel(() => homeAdmin.removeClient(parsed.data.id));
  if (isPanelFailure(result) || result !== null) redirect(backClient("error"));
  refreshStore();
  redirect(backClient("cliente-eliminado"));
}
