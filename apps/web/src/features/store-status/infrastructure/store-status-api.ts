import { z } from "zod";

import { unavailableError } from "@/shared/lib/panel-errors";

/*
 * Traducción de GET /store-status y /admin/store-status (apps/api/openapi.yaml).
 * Puro (sin server-only ni Next.js) para poder probarlo.
 */

const ApiStatus = z.object({ purchasesEnabled: z.boolean() });

/** Panel: un cuerpo inesperado cuenta como API no disponible. */
export function toAdminPurchasesEnabled(body: unknown): boolean {
  const parsed = ApiStatus.safeParse(body);
  if (!parsed.success) throw unavailableError(parsed.error);
  return parsed.data.purchasesEnabled;
}

/** Tienda: un cuerpo inesperado cuenta como compras abiertas (la API tiene la última palabra). */
export function toPublicPurchasesEnabled(body: unknown): boolean {
  const parsed = ApiStatus.safeParse(body);
  return parsed.success ? parsed.data.purchasesEnabled : true;
}
