import { z } from "zod";

import type { Prisma } from "../../generated/prisma/client.js";
import { errors } from "../../lib/errors.js";
import type { PrismaClient } from "../../lib/prisma.js";
import { writeAudit, type Actor } from "../audit.js";

/**
 * Interruptor de compras en línea. El Administrador lo apaga desde el panel
 * (p. ej. vacaciones o sin capacidad de fabricación): mientras está apagado nadie
 * agrega productos al carrito ni crea pedidos. Los pedidos ya creados siguen su
 * curso (se pueden pagar y gestionar). Sin fila de configuración, las compras
 * están habilitadas.
 */

export const PAUSED_MESSAGE_MAX = 300;

/** Texto que ve el cliente si el Administrador no escribe uno propio. */
export const DEFAULT_PAUSED_MESSAGE =
  "Las compras en línea están pausadas por ahora. Escríbenos por WhatsApp o correo y te ayudamos con tu pedido.";

export const purchaseStatusBody = z.strictObject({
  enabled: z.boolean("Indica si las compras quedan habilitadas."),
  /** Vacío o ausente = texto por defecto. */
  message: z
    .string()
    .trim()
    .max(PAUSED_MESSAGE_MAX, `El aviso admite hasta ${String(PAUSED_MESSAGE_MAX)} caracteres.`)
    .nullish()
    .transform((value) => (value ? value : null)),
});
export type PurchaseStatusInput = z.output<typeof purchaseStatusBody>;

export interface PurchaseStatusDto {
  enabled: boolean;
  /** Aviso que ve el cliente mientras están pausadas (siempre con texto). */
  message: string;
}

export interface AdminPurchaseStatusDto {
  enabled: boolean;
  /** Aviso propio del Administrador; null = se usa el por defecto. */
  message: string | null;
  defaultMessage: string;
  updatedAt: string | null;
}

type SettingsReader = Pick<PrismaClient, "setting"> | Pick<Prisma.TransactionClient, "setting">;

async function readRow(db: SettingsReader) {
  return db.setting.findUnique({
    where: { id: 1 },
    select: { purchasesEnabled: true, purchasesPausedMessage: true, updatedAt: true },
  });
}

/** Estado público (GET /store-purchases). */
export async function getPurchaseStatus(db: SettingsReader): Promise<PurchaseStatusDto> {
  const row = await readRow(db);
  return {
    enabled: row?.purchasesEnabled ?? true,
    message: row?.purchasesPausedMessage ?? DEFAULT_PAUSED_MESSAGE,
  };
}

export async function getAdminPurchaseStatus(db: SettingsReader): Promise<AdminPurchaseStatusDto> {
  const row = await readRow(db);
  return {
    enabled: row?.purchasesEnabled ?? true,
    message: row?.purchasesPausedMessage ?? null,
    defaultMessage: DEFAULT_PAUSED_MESSAGE,
    updatedAt: row ? row.updatedAt.toISOString() : null,
  };
}

/**
 * Corta la operación si las compras están pausadas (409, reason
 * `purchases_paused`). Lo llaman agregar al carrito y crear el pedido.
 */
export async function assertPurchasesEnabled(db: SettingsReader): Promise<void> {
  const status = await getPurchaseStatus(db);
  if (!status.enabled) {
    throw errors.conflict(status.message, { reason: "purchases_paused" });
  }
}

/** Guarda el interruptor y el aviso. Si la fila de configuración falta, se crea con el retiro deshabilitado. */
export async function setPurchaseStatus(
  prisma: Pick<PrismaClient, "$transaction">,
  input: PurchaseStatusInput,
  actor: Actor,
  requestId?: string,
): Promise<AdminPurchaseStatusDto> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('totalkids:settings'))`;
    const before = await getAdminPurchaseStatus(tx);
    await tx.setting.upsert({
      where: { id: 1 },
      create: {
        id: 1,
        pickupDetails: "",
        pickupEnabled: false,
        purchasesEnabled: input.enabled,
        purchasesPausedMessage: input.message,
      },
      update: { purchasesEnabled: input.enabled, purchasesPausedMessage: input.message },
    });
    const changes: Record<
      string,
      { before: boolean | string | null; after: boolean | string | null }
    > = {};
    if (before.enabled !== input.enabled) {
      changes.purchasesEnabled = { before: before.enabled, after: input.enabled };
    }
    if (before.message !== input.message) {
      changes.purchasesPausedMessage = { before: before.message, after: input.message };
    }
    if (Object.keys(changes).length > 0) {
      await writeAudit(
        tx,
        actor,
        {
          action: "settings.purchases_changed",
          resourceType: "settings",
          resourceId: "1",
          details: { changes },
        },
        requestId,
      );
    }
    return getAdminPurchaseStatus(tx);
  });
}
