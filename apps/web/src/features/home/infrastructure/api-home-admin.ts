import "server-only";

import { serverEnv } from "@/shared/config/server-env";
import { panelGet, panelSend, panelSendForm } from "@/shared/infrastructure/panel-api";
import { businessFieldErrors, isPanelApiError } from "@/shared/lib/panel-errors";

import type { ClientResult, HomeAdmin, SlideResult } from "../application/ports";
import { toAdminClients, toAdminHome, toProductOptions } from "./home-content-api";

const CLIENT_NOT_FOUND = "Ese cliente ya no existe. Recarga la página.";

/** La respuesta de un cliente se relee de la lista (una sola traducción). */
async function attemptClient(run: () => Promise<{ body: unknown }>): Promise<ClientResult> {
  try {
    const response = await run();
    const id = (response.body as { id?: unknown } | null)?.id;
    const clients = toAdminClients(await panelGet("/admin/client-logos"), api());
    const client = clients.find((c) => c.id === id);
    return client ? { ok: true, client } : { ok: false, errors: { form: CLIENT_NOT_FOUND } };
  } catch (error) {
    return { ok: false, errors: businessFieldErrors(error, CLIENT_NOT_FOUND) };
  }
}

/**
 * Portada en la API (/admin/home-slides, /admin/home-settings, /admin/client-logos). La API valida,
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

  async listClients() {
    return toAdminClients(await panelGet("/admin/client-logos"), api());
  },

  createClient(name, file) {
    const form = new FormData();
    form.set("name", name);
    form.set("file", file, file.name);
    return attemptClient(() => panelSendForm("/admin/client-logos", form));
  },

  updateClient(id, patch) {
    return attemptClient(() =>
      panelSend(`/admin/client-logos/${enc(id)}`, { method: "PATCH", body: patch }),
    );
  },

  async removeClient(id) {
    try {
      await panelSend(`/admin/client-logos/${enc(id)}`, { method: "DELETE" });
      return null;
    } catch (error) {
      if (isPanelApiError(error) && error.kind === "not-found") return null;
      return businessFieldErrors(error, CLIENT_NOT_FOUND);
    }
  },

  setClientImage(id, file) {
    const form = new FormData();
    form.set("file", file, file.name);
    return attemptClient(() => panelSendForm(`/admin/client-logos/${enc(id)}/image`, form, "PUT"));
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
