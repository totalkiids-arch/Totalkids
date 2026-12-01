"use server";

import type { Route } from "next";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getAdminSession } from "@/features/auth";
import { canAccessSection } from "@/features/users";
import { attemptPanel, isPanelFailure, type PanelFailure } from "@/shared/lib/panel-errors";

import { STORE_WORKS_TAG, workAdmin } from "../container";
import type { WorkResult } from "../application/ports";
import type { FieldErrors, WorkPhoto } from "../domain/work";

type WorkResultLike = WorkResult<WorkPhoto>;

/*
 * Mutaciones de Trabajos realizados. Cada acción comprueba el rol (una acción
 * se puede invocar sin pasar por la pantalla, y la API vuelve a autorizar),
 * valida la forma con zod y delega en el puerto (la API). Cada cambio invalida
 * la caché del inicio. Los formularios funcionan sin JavaScript (redirect).
 */

const FORBIDDEN = "Tu rol no puede modificar trabajos realizados. Ingresa como Administrador.";
const UNREADABLE = "No pudimos leer el formulario. Recarga la página.";
const PATH = "/admin/trabajos";

const enc = encodeURIComponent;
const workPath = (id: string, query = "", hash = "") =>
  `${PATH}/${enc(id)}${query ? `?${query}` : ""}${hash}` as Route;

async function canEdit() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/ingresar");
  return canAccessSection(session.role, "trabajos");
}

/** El inicio guarda los trabajos 60 s: un cambio del panel se ve de inmediato. */
function refreshStore(id?: string) {
  updateTag(STORE_WORKS_TAG);
  revalidatePath("/");
  revalidatePath(PATH);
  if (id) revalidatePath(`${PATH}/${id}`);
}

const str = (max: number) => z.string().max(max);
const Id = str(40).min(1);
const Direction = z.enum(["up", "down"]);

// ── Trabajo ──────────────────────────────────────────────────────────────────

export interface WorkFormValues {
  title: string;
  description: string;
  commune: string;
  order: string;
  active: boolean;
}

export interface WorkFormState {
  values: WorkFormValues;
  errors: FieldErrors;
}

const WorkForm = z.object({
  id: str(40),
  title: str(1000),
  description: str(4000),
  commune: str(1000),
  order: str(20),
});

export async function saveWorkAction(
  previous: WorkFormState,
  formData: FormData,
): Promise<WorkFormState> {
  if (!(await canEdit())) return { ...previous, errors: { form: FORBIDDEN } };
  const parsed = WorkForm.safeParse({
    id: formData.get("id") ?? "",
    title: formData.get("title") ?? "",
    description: formData.get("description") ?? "",
    commune: formData.get("commune") ?? "",
    order: formData.get("order") ?? "",
  });
  if (!parsed.success) return { ...previous, errors: { form: UNREADABLE } };

  const { id, ...rest } = parsed.data;
  const values = { ...rest, active: formData.get("active") === "1" };
  const result = await attemptPanel(() => workAdmin.save(id || null, values));
  if (isPanelFailure(result)) return { values, errors: { form: result.failed } };
  if (!result.ok) return { values, errors: result.errors };

  refreshStore(result.value.id);
  // Un trabajo nuevo sigue en su ficha para subir las fotos.
  redirect(
    id
      ? workPath(result.value.id, "aviso=guardado")
      : workPath(result.value.id, "aviso=creado", "#fotos"),
  );
}

const ToggleForm = z.object({
  id: Id,
  active: z.enum(["0", "1"]),
  from: z.enum(["lista", "ficha"]),
});

export async function toggleWorkAction(formData: FormData) {
  if (!(await canEdit())) redirect("/admin");
  const parsed = ToggleForm.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(PATH);

  const { id, active, from } = parsed.data;
  const work = await attemptPanel(() => workAdmin.setActive(id, active === "1"));
  refreshStore(id);
  const notice = isPanelFailure(work)
    ? "error"
    : work
      ? work.active
        ? "activado"
        : "desactivado"
      : "no-existe";
  redirect(
    from === "ficha" && work
      ? workPath(id, `aviso=${notice}`)
      : (`${PATH}?aviso=${notice}` as Route),
  );
}

const MoveForm = z.object({ id: Id, direction: Direction });

export async function moveWorkAction(formData: FormData) {
  if (!(await canEdit())) redirect("/admin");
  const parsed = MoveForm.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(PATH);

  const moved = await attemptPanel(() => workAdmin.move(parsed.data.id, parsed.data.direction));
  refreshStore();
  redirect(
    `${PATH}?aviso=${isPanelFailure(moved) ? "error" : moved ? "ordenado" : "no-ordenado"}` as Route,
  );
}

const IdForm = z.object({ id: Id });

export async function deleteWorkAction(formData: FormData) {
  if (!(await canEdit())) redirect("/admin");
  const parsed = IdForm.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(PATH);

  const removed = await attemptPanel(() => workAdmin.remove(parsed.data.id));
  refreshStore();
  redirect(
    `${PATH}?aviso=${isPanelFailure(removed) ? "error" : removed ? "eliminado" : "no-existe"}` as Route,
  );
}

// ── Fotos ────────────────────────────────────────────────────────────────────

export type PhotoUploadResult = { ok: true } | { ok: false; errors: FieldErrors };

const UploadFields = z.object({ workId: Id, alt: str(1000) });

/**
 * Sube UNA foto (la pantalla con JavaScript llama una vez por archivo, así
 * cada envío pesa como máximo 2 MB y no choca con el límite de las Server
 * Actions). Devuelve los errores por campo (file, alt o form).
 */
export async function uploadWorkPhotoAction(formData: FormData): Promise<PhotoUploadResult> {
  if (!(await canEdit())) return { ok: false, errors: { form: FORBIDDEN } };
  const parsed = UploadFields.safeParse({
    workId: formData.get("workId") ?? "",
    alt: formData.get("alt") ?? "",
  });
  const file = formData.get("file");
  if (!parsed.success) return { ok: false, errors: { form: UNREADABLE } };
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, errors: { file: "Elige una imagen JPG, PNG o WebP." } };
  }
  const result = await attemptPanel(() =>
    workAdmin.addPhoto(parsed.data.workId, { file, alt: parsed.data.alt }),
  );
  if (isPanelFailure(result)) return { ok: false, errors: { form: result.failed } };
  if (!result.ok) return { ok: false, errors: result.errors };
  refreshStore(parsed.data.workId);
  return { ok: true };
}

/**
 * Sin JavaScript: el formulario envía las fotos elegidas con un texto
 * alternativo cada una (en el mismo orden). Se suben una por una; al primer
 * error se detiene y lo informa.
 */
export async function uploadWorkPhotosFormAction(formData: FormData): Promise<void> {
  if (!(await canEdit())) redirect("/admin");
  const parsedId = Id.safeParse(formData.get("workId"));
  if (!parsedId.success) redirect(PATH);
  const workId: string = parsedId.data;
  const files = formData.getAll("file").filter((f): f is File => f instanceof File && f.size > 0);
  const alts = formData.getAll("alt").map((a) => (typeof a === "string" ? a : ""));
  if (files.length === 0) redirect(workPath(workId, "aviso=sin-archivo", "#fotos"));

  let uploaded = 0;
  let failure: string | null = null;
  for (const [index, file] of files.entries()) {
    const alt = alts[index] ?? alts[0] ?? "";
    const result: WorkResultLike | PanelFailure = await attemptPanel(() =>
      workAdmin.addPhoto(workId, { file, alt }),
    );
    if (isPanelFailure(result)) failure = result.failed;
    else if (!result.ok) {
      failure = result.errors.file ?? result.errors.alt ?? result.errors.form ?? UNREADABLE;
    }
    if (failure !== null) break;
    uploaded += 1;
  }
  refreshStore(workId);
  redirect(
    failure === null
      ? workPath(workId, `aviso=fotos-subidas&subidas=${String(uploaded)}`, "#fotos")
      : workPath(
          workId,
          `aviso=foto-error&subidas=${String(uploaded)}&detalle=${enc(failure.slice(0, 200))}`,
          "#fotos",
        ),
  );
}

export interface PhotoAltState {
  alt: string;
  error: string | null;
  saved: boolean;
}

const AltForm = z.object({ workId: Id, photoId: Id, alt: str(1000) });

export async function updateWorkPhotoAltAction(
  previous: PhotoAltState,
  formData: FormData,
): Promise<PhotoAltState> {
  if (!(await canEdit())) return { ...previous, error: FORBIDDEN, saved: false };
  const parsed = AltForm.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ...previous, error: UNREADABLE, saved: false };
  const { workId, photoId, alt } = parsed.data;
  const result = await attemptPanel(() => workAdmin.updatePhotoAlt(workId, photoId, alt));
  if (isPanelFailure(result)) return { alt, error: result.failed, saved: false };
  if (!result.ok) {
    return { alt, error: result.errors.alt ?? result.errors.form ?? UNREADABLE, saved: false };
  }
  refreshStore(workId);
  return { alt: result.value.alt, error: null, saved: true };
}

const PhotoMoveForm = z.object({ workId: Id, photoId: Id, direction: Direction });

export async function moveWorkPhotoAction(formData: FormData) {
  if (!(await canEdit())) redirect("/admin");
  const parsed = PhotoMoveForm.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(PATH);
  const { workId, photoId, direction } = parsed.data;
  const moved = await attemptPanel(() => workAdmin.movePhoto(workId, photoId, direction));
  refreshStore(workId);
  redirect(
    workPath(
      workId,
      `aviso=${isPanelFailure(moved) ? "error" : moved ? "foto-ordenada" : "foto-no-ordenada"}`,
      "#fotos",
    ),
  );
}

const PhotoIdForm = z.object({ workId: Id, photoId: Id });

export async function deleteWorkPhotoAction(formData: FormData) {
  if (!(await canEdit())) redirect("/admin");
  const parsed = PhotoIdForm.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(PATH);
  const { workId, photoId } = parsed.data;
  const removed = await attemptPanel(() => workAdmin.removePhoto(workId, photoId));
  refreshStore(workId);
  redirect(
    workPath(
      workId,
      `aviso=${isPanelFailure(removed) ? "error" : removed ? "foto-eliminada" : "foto-no-existe"}`,
      "#fotos",
    ),
  );
}
