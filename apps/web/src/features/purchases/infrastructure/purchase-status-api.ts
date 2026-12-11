import { z } from "zod";

import { unavailableError } from "@/shared/lib/panel-errors";

import {
  PURCHASES_OPEN,
  type AdminPurchaseStatus,
  type PurchaseStatus,
} from "../domain/purchase-status";

/*
 * Traducción de GET /store-purchases y /admin/store-purchases (apps/api/openapi.yaml).
 * Puro (sin server-only ni Next.js) para poder probarlo.
 */

const ApiPublic = z.object({ enabled: z.boolean(), message: z.string() });

const ApiAdmin = z.object({
  enabled: z.boolean(),
  message: z.string().nullable(),
  defaultMessage: z.string(),
  updatedAt: z.string().nullable(),
});

/** Tienda: un cuerpo inesperado cuenta como compras habilitadas. */
export function toPublicStatus(body: unknown): PurchaseStatus {
  const parsed = ApiPublic.safeParse(body);
  return parsed.success ? parsed.data : PURCHASES_OPEN;
}

/** Panel: un cuerpo inesperado cuenta como API no disponible. */
export function toAdminStatus(body: unknown): AdminPurchaseStatus {
  const parsed = ApiAdmin.safeParse(body);
  if (!parsed.success) throw unavailableError(parsed.error);
  return parsed.data;
}
