"use server";

import type { Route } from "next";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getAdminSession } from "@/features/auth";
import { canAccessSection } from "@/features/users";
import { attemptPanel, isPanelFailure } from "@/shared/lib/panel-errors";

import { externalCatalog } from "../container";
import { EXTERNAL_SOURCES, parseExternalQuery, toExternalSearch } from "../domain/external-product";

/*
 * Acciones del catálogo externo Línea JUNJI. Solo Administrador (sección
 * "catalogo-externo"): se comprueba aquí y la API lo vuelve a exigir.
 * Funcionan sin JavaScript (form + redirect).
 */

const PATH = "/admin/catalogo-externo";

const Form = z.object({
  id: z.uuid(),
  status: z.enum(["reviewed", "discarded", "new"]).optional(),
  volver: z.string().max(400).optional(),
});

/** Vuelve al listado con sus filtros (releídos por el dominio: solo valores conocidos). */
function back(aviso: string, volver = ""): Route {
  const query = parseExternalQuery(Object.fromEntries(new URLSearchParams(volver)));
  return `${PATH}${toExternalSearch(query, { aviso })}` as Route;
}

async function readForm(formData: FormData) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/ingresar");
  if (!canAccessSection(session.role, "catalogo-externo")) redirect(back("sin-permiso"));
  const parsed = Form.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(back("ilegible"));
  return parsed.data;
}

const STATUS_NOTICE = { reviewed: "revisado", discarded: "descartado", new: "nuevo" } as const;

export async function setExternalStatusAction(formData: FormData) {
  const { id, status, volver } = await readForm(formData);
  if (!status) redirect(back("ilegible", volver));
  const result = await attemptPanel(() => externalCatalog.setStatus(id, status));
  revalidatePath(PATH);
  if (isPanelFailure(result)) redirect(back("error", volver));
  redirect(back(result ? STATUS_NOTICE[status] : "sin-cambios", volver));
}

/** «Pasar a mi catálogo»: crea el borrador y abre su ficha en Productos. */
export async function draftFromExternalAction(formData: FormData) {
  const { id, volver } = await readForm(formData);
  const result = await attemptPanel(() => externalCatalog.createDraft(id));
  revalidatePath(PATH);
  if (isPanelFailure(result)) redirect(back("error", volver));
  if (!result.ok) {
    redirect(
      back(
        result.reason === "no-category"
          ? "sin-categoria"
          : result.reason === "imported"
            ? "ya-en-catalogo"
            : "no-existe",
        volver,
      ),
    );
  }
  redirect(`/admin/productos/${result.productId}?aviso=desde-catalogo-externo` as Route);
}

const SyncForm = z.object({
  source: z.enum(EXTERNAL_SOURCES).optional(),
  volver: z.string().max(400).optional(),
});

/** «Revisar ahora» (un sitio) o «Revisar todos» (sin sitio): la revisión queda en cola. */
export async function requestSyncAction(formData: FormData) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/ingresar");
  if (!canAccessSection(session.role, "catalogo-externo")) redirect(back("sin-permiso"));
  const parsed = SyncForm.safeParse(
    Object.fromEntries([...formData].filter(([, value]) => value !== "")),
  );
  if (!parsed.success) redirect(back("ilegible"));
  const { source, volver } = parsed.data;
  const result = await attemptPanel(() => externalCatalog.requestSync(source));
  revalidatePath(PATH);
  if (isPanelFailure(result)) redirect(back("error", volver));
  redirect(back(result.ok ? "en-cola" : "no-disponible", volver));
}
