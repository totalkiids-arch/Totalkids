import "server-only";

import { randomUUID } from "node:crypto";

import { apiFetch } from "@/shared/infrastructure/api-client";

import type { StoreStatusSource } from "../application/ports";
import { toPublicPurchasesEnabled } from "./store-status-api";

/**
 * Estado de las compras desde la API pública (GET /store-status, sin sesión).
 * Se guarda 60 s con la etiqueta STORE_STATUS_TAG, que el panel invalida al
 * cambiarlo. Si la API no responde se asume abierta.
 */
export const STORE_STATUS_TAG = "tienda-compras";

export const apiStoreStatusSource: StoreStatusSource = {
  async purchasesEnabled() {
    try {
      const response = await apiFetch("/api/v1/store-status", {
        requestId: randomUUID(),
        timeoutMs: 2000,
        cache: "force-cache",
        next: { revalidate: 60, tags: [STORE_STATUS_TAG] },
      });
      if (!response.ok) return true;
      return toPublicPurchasesEnabled(await response.json());
    } catch {
      return true;
    }
  },
};
