import type { Prisma } from "../../generated/prisma/client.js";
import { errors } from "../../lib/errors.js";
import type { PrismaClient } from "../../lib/prisma.js";
import { writeAudit, type Actor } from "../audit.js";

/**
 * Pausar las compras: un interruptor del panel (solo Administrador) que deja
 * la tienda como vitrina. Se siguen viendo los productos, pero no se puede
 * agregar al carrito, crear pedidos ni iniciar pagos. Sin fila de
 * configuración, las compras están abiertas.
 */

export const PURCHASES_PAUSED_MESSAGE =
  "Por ahora no estamos recibiendo compras en la tienda. Puedes revisar los productos y escribirnos si te interesa alguno.";

type SettingsReader = Pick<PrismaClient, "setting"> | Prisma.TransactionClient;

export interface AdminStoreStatus {
  purchasesEnabled: boolean;
  updatedAt: string | null;
}

export async function getStoreStatus(db: SettingsReader): Promise<{ purchasesEnabled: boolean }> {
  const s = await db.setting.findUnique({ where: { id: 1 }, select: { purchasesEnabled: true } });
  return { purchasesEnabled: s?.purchasesEnabled ?? true };
}

export async function getAdminStoreStatus(db: SettingsReader): Promise<AdminStoreStatus> {
  const s = await db.setting.findUnique({
    where: { id: 1 },
    select: { purchasesEnabled: true, updatedAt: true },
  });
  return {
    purchasesEnabled: s?.purchasesEnabled ?? true,
    updatedAt: s ? s.updatedAt.toISOString() : null,
  };
}

/** 409 `purchases_paused` si el Administrador pausó las compras. */
export async function assertPurchasesOpen(db: SettingsReader): Promise<void> {
  const { purchasesEnabled } = await getStoreStatus(db);
  if (!purchasesEnabled) {
    throw errors.conflict(PURCHASES_PAUSED_MESSAGE, { reason: "purchases_paused" });
  }
}

/** Si la fila de configuración falta, se crea con el retiro deshabilitado (como la plantilla). */
export async function setPurchasesEnabled(
  prisma: Pick<PrismaClient, "$transaction">,
  enabled: boolean,
  actor: Actor,
  requestId?: string,
): Promise<AdminStoreStatus> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('totalkids:settings'))`;
    const before = (await getStoreStatus(tx)).purchasesEnabled;
    await tx.setting.upsert({
      where: { id: 1 },
      create: { id: 1, pickupDetails: "", pickupEnabled: false, purchasesEnabled: enabled },
      update: { purchasesEnabled: enabled },
    });
    if (before !== enabled) {
      await writeAudit(
        tx,
        actor,
        {
          action: enabled ? "settings.purchases_resumed" : "settings.purchases_paused",
          resourceType: "settings",
          resourceId: "1",
          details: { changes: { purchasesEnabled: { before, after: enabled } } },
        },
        requestId,
      );
    }
    return getAdminStoreStatus(tx);
  });
}
