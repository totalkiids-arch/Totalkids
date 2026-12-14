import "server-only";

import { panelGet, panelSend } from "@/shared/infrastructure/panel-api";

import type { PurchaseStatusAdmin } from "../application/ports";
import { toAdminStatus } from "./purchase-status-api";

/** Compras en línea en la API (/admin/store-purchases, solo Administrador). */
export const apiPurchaseStatusAdmin: PurchaseStatusAdmin = {
  async get() {
    return toAdminStatus(await panelGet("/admin/store-purchases"));
  },
  async set(input) {
    const response = await panelSend("/admin/store-purchases", { method: "PUT", body: input });
    return toAdminStatus(response.body);
  },
};
