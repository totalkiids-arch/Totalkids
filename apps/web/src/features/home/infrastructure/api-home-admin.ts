import "server-only";

import { serverEnv } from "@/shared/config/server-env";
import { panelGet, panelSend, panelSendForm } from "@/shared/infrastructure/panel-api";
import { businessFieldErrors, isPanelApiError } from "@/shared/lib/panel-errors";

import type { HomeAdmin, SlideResult } from "../application/ports";
import { toAdminHome, toProductOptions } from "./home-content-api";

/**
 * Portada en la API (/admin/home-slides, /admin/home-settings). La API valida,
 * autoriza (solo Administrador) y registra cada cambio en Actividad.
 */

const enc = encodeURIComponent;
const NOT_FOUND = "Esa diapositiva ya no existe. Recarga la página.";
const api = () => serverEnv.API_URL;

/** La respuesta de una diapositiva se relee de la lista (una sola traducción). */
async function reread(id: string): Promise<SlideResult> {
  const home = toAdminHome(await panelGet("/admin/home-slides"), api());
  const slide = home.slides.find((s) => s.id === id);
  return slide ? { ok: true, slide } : { ok: false, errors: { form: NOT_FOUND } };
}

async function attempt(run: () => Promise<{ body: unknown }>): Promise<SlideResult> {
  try {
    const response = await run();
    const id = (response.body as { id?: unknown } | null)?.id;
    if (typeof id !== "string") return { ok: false, errors: { form: NOT_FOUND } };
    return await reread(id);
  } catch (error) {
    return { ok: false, errors: businessFieldErrors(error, NOT_FOUND) };
  }
}

export const apiHomeAdmin: HomeAdmin = {
  async get() {
    return toAdminHome(await panelGet("/admin/home-slides"), api());
  },

  save(id, draft) {
    return attempt(() =>
      id
        ? panelSend(`/admin/home-slides/${enc(id)}`, { method: "PATCH", body: draft })
        : panelSend("/admin/home-slides", { body: draft }),
    );
  },

  setActive(id, active) {
    return attempt(() =>
      panelSend(`/admin/home-slides/${enc(id)}`, { method: "PATCH", body: { active } }),
    );
  },

  async remove(id) {
    try {
      await panelSend(`/admin/home-slides/${enc(id)}`, { method: "DELETE" });
      return null;
    } catch (error) {
      if (isPanelApiError(error) && error.kind === "not-found") return null;
      return businessFieldErrors(error, NOT_FOUND);
    }
  },

  setImage(id, file, alt) {
    const form = new FormData();
    form.set("file", file, file.name);
    form.set("alt", alt);
    return attempt(() => panelSendForm(`/admin/home-slides/${enc(id)}/image`, form, "PUT"));
  },

  removeImage(id) {
    return attempt(() => panelSend(`/admin/home-slides/${enc(id)}/image`, { method: "DELETE" }));
  },

  async searchProducts(q) {
    const params = new URLSearchParams({ page: "1", pageSize: "8", q });
    return toProductOptions(await panelGet(`/admin/products?${params.toString()}`));
  },

  async setShowWorkshopMap(show) {
    const response = await panelSend("/admin/home-settings", {
      method: "PUT",
      body: { showWorkshopMap: show },
    });
    return (response.body as { showWorkshopMap?: unknown }).showWorkshopMap === true;
  },
};
