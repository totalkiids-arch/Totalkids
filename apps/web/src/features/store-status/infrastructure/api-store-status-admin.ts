import "server-only";

import { panelGet, panelSend } from "@/shared/infrastructure/panel-api";

import type { StoreStatusAdmin } from "../application/ports";
import { toAdminPurchasesEnabled } from "./store-status-api";

/** Estado de las compras en la API (/admin/store-status, solo Administrador). */
export const apiStoreStatusAdmin: StoreStatusAdmin = {
  async get() {
    return toAdminPurchasesEnabled(await panelGet("/admin/store-status"));
  },
  async set(purchasesEnabled) {
    const response = await panelSend("/admin/store-status", {
      method: "PUT",
      body: { purchasesEnabled },
    });
    return toAdminPurchasesEnabled(response.body);
  },
};
