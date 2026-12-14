"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getAdminSession } from "@/features/auth";
import { canAccessSection } from "@/features/users";
import { attemptPanel, isPanelFailure } from "@/shared/lib/panel-errors";

import { PURCHASES_TAG, purchaseStatusAdmin } from "../container";
import { PAUSED_MESSAGE_MAX } from "../domain/purchase-status";

const PATH = "/admin/compras";

const Form = z.object({
  enabled: z.enum(["1", "0"]),
  message: z.string().max(PAUSED_MESSAGE_MAX).optional(),
});

/** Pausa o reanuda las compras tras verificar el rol también en el servidor. */
export async function setPurchaseStatusAction(formData: FormData) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/ingresar");
  if (!canAccessSection(session.role, "compras")) redirect("/admin");

  const parsed = Form.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`${PATH}?aviso=invalido`);

  const enabled = parsed.data.enabled === "1";
  const message = parsed.data.message?.trim() || null;
  const saved = await attemptPanel(() => purchaseStatusAdmin.set({ enabled, message }));
  if (isPanelFailure(saved)) redirect(`${PATH}?aviso=error`);
  // Ficha, carrito y checkout leen el estado: se invalidan todas las páginas de la tienda.
  updateTag(PURCHASES_TAG);
  revalidatePath("/", "layout");
  redirect(`${PATH}?aviso=${enabled ? "reanudadas" : "pausadas"}`);
}
