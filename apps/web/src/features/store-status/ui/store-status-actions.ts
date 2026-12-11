"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";

import { getAdminSession } from "@/features/auth";
import { attemptPanel, isPanelFailure } from "@/shared/lib/panel-errors";

import { STORE_STATUS_TAG, storeStatusAdmin } from "../container";

const PATH = "/admin";

/** Pausa o reactiva las compras; el rol se verifica también aquí (y en la API). */
export async function setPurchasesEnabledAction(formData: FormData) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/ingresar");
  if (session.role !== "admin") redirect(PATH);

  const value = formData.get("compras");
  if (value !== "abrir" && value !== "pausar") redirect(PATH);

  const saved = await attemptPanel(() => storeStatusAdmin.set(value === "abrir"));
  if (isPanelFailure(saved)) redirect(`${PATH}?compras=error`);
  // La tienda lo lee desde su layout, la ficha, el carrito y el checkout.
  updateTag(STORE_STATUS_TAG);
  revalidatePath("/", "layout");
  redirect(`${PATH}?compras=${saved ? "abiertas" : "pausadas"}`);
}
