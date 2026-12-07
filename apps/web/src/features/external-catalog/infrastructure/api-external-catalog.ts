import "server-only";

import { panelGet, panelSend } from "@/shared/infrastructure/panel-api";
import { isPanelApiError } from "@/shared/lib/panel-errors";

import type { ExternalCatalog } from "../application/ports";
import { toApiSearch } from "../domain/external-product";
import { toDraftProductId, toExternalPage, toQueuedCount } from "./external-products-api";

const path = (id: string) => `/admin/external-products/${encodeURIComponent(id)}` as const;

/** Catálogo externo Línea JUNJI en la API (solo Administrador). */
export const apiExternalCatalog: ExternalCatalog = {
  async list(query) {
    return toExternalPage(await panelGet(`/admin/external-products?${toApiSearch(query)}`));
  },

  async setStatus(id, status) {
    try {
      await panelSend(path(id), { method: "PATCH", body: { status } });
      return true;
    } catch (error) {
      // 404: ya no existe; 409: ya tenía ese estado o ya está en tu catálogo.
      if (isPanelApiError(error) && ["not-found", "conflict", "validation"].includes(error.kind)) {
        return false;
      }
      throw error;
    }
  },

  async createDraft(id) {
    try {
      const response = await panelSend(`${path(id)}/draft`, { method: "POST" });
      return { ok: true, productId: toDraftProductId(response.body) };
    } catch (error) {
      if (isPanelApiError(error)) {
        if (error.kind === "not-found" || error.kind === "validation") {
          return { ok: false, reason: "not-found" };
        }
        if (error.kind === "conflict") {
          // La API distingue «ya está en tu catálogo» de «falta la categoría Línea JUNJI».
          return {
            ok: false,
            reason: /categor/i.test(error.message) ? "no-category" : "imported",
          };
        }
      }
      throw error;
    }
  },

  async requestSync(source) {
    try {
      const response = await panelSend("/admin/external-products/sync", {
        method: "POST",
        body: source ? { source } : {},
      });
      return { ok: true, queued: toQueuedCount(response.body) };
    } catch (error) {
      // 409: ya en cola o revisado hace poco.
      if (isPanelApiError(error) && error.kind === "conflict") return { ok: false };
      throw error;
    }
  },
};
