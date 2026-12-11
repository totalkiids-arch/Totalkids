import "server-only";

import { randomUUID } from "node:crypto";

import { apiFetch } from "@/shared/infrastructure/api-client";

import type { PurchaseStatusSource } from "../application/ports";
import { PURCHASES_OPEN } from "../domain/purchase-status";
import { toPublicStatus } from "./purchase-status-api";

/**
 * Estado de las compras desde la API pública (GET /store-purchases, sin sesión).
 * Se guarda 60 s con la etiqueta PURCHASES_TAG, que el panel invalida al
 * cambiarlo. Si la API no responde, la tienda las muestra habilitadas.
 */
export const PURCHASES_TAG = "tienda-compras";

export const apiPurchaseStatusSource: PurchaseStatusSource = {
  async current() {
    try {
      const response = await apiFetch("/api/v1/store-purchases", {
        requestId: randomUUID(),
        timeoutMs: 2000,
        cache: "force-cache",
        next: { revalidate: 60, tags: [PURCHASES_TAG] },
      });
      if (!response.ok) return PURCHASES_OPEN;
      return toPublicStatus(await response.json());
    } catch {
      return PURCHASES_OPEN;
    }
  },
};
