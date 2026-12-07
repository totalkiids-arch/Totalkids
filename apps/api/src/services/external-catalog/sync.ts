import { Prisma } from "../../generated/prisma/client.js";
import type { ExternalSource, ExternalSyncStatus } from "../../generated/prisma/enums.js";
import type { PrismaClient } from "../../lib/prisma.js";
import { cleanScraped } from "./sources.js";

/**
 * Guarda el resultado de revisar un sitio (catálogo externo JUNJI):
 *
 * - Un mueble que no estaba queda «nuevo», con su primer precio en el historial.
 * - Uno que ya estaba se actualiza; si cambió el precio, se guarda el anterior
 *   (para «Bajó de precio») y el nuevo en el historial.
 * - Uno que ya no aparece queda «ya no está en el sitio». Si vuelve, queda
 *   «nuevo» otra vez. Lo descartado sigue descartado y lo pasado a la tienda
 *   conserva su estado.
 *
 * Todo en una transacción, con una fila en external_sync_runs para el resumen
 * del panel. Lo pueden llamar el worker y el comando manual.
 */

export interface SyncResult {
  /** error: el sitio no trajo nada y se dejó todo como estaba. */
  status: "ok" | "error";
  found: number;
  created: number;
  updated: number;
  gone: number;
  /** Ítems que el adaptador entregó mal y se dejaron fuera. */
  rejected: number;
}

type Db = Pick<PrismaClient, "$transaction" | "externalSyncRun">;

export async function syncSource(
  prisma: Db,
  source: ExternalSource,
  items: readonly unknown[],
  options: { startedAt: Date; now?: Date },
): Promise<SyncResult> {
  const now = options.now ?? new Date();
  const { products, rejected } = cleanScraped(source, items);

  return prisma.$transaction(
    async (tx) => {
      const existing = new Map(
        (await tx.externalProduct.findMany({ where: { source } })).map((p) => [p.externalId, p]),
      );

      // Cero muebles en un sitio que tenía: lo más probable es que cambió su
      // diseño y el adaptador ya no lo lee. No se marca nada como retirado.
      const visible = [...existing.values()].some((p) => p.status !== "gone");
      if (products.length === 0 && visible) {
        await tx.externalSyncRun.create({
          data: {
            source,
            startedAt: options.startedAt,
            finishedAt: now,
            status: "error",
            error: "No se encontró ningún mueble: puede que el sitio haya cambiado su diseño.",
          },
        });
        return { status: "error", found: 0, created: 0, updated: 0, gone: 0, rejected };
      }

      let created = 0;
      let updated = 0;

      for (const item of products) {
        const fields = {
          url: item.url,
          name: item.name,
          originCategory: item.originCategory,
          sku: item.sku,
          currency: item.currency,
          priceNote: item.priceNote,
          dimensions: item.dimensions,
          materials: item.materials,
          imageUrl: item.imageUrl,
          imageUrls: item.images,
          description: item.description,
          details: item.details.length > 0 ? item.details : Prisma.DbNull,
          lastSeenAt: now,
        };
        const current = existing.get(item.externalId);
        if (!current) {
          await tx.externalProduct.create({
            data: {
              ...fields,
              source,
              externalId: item.externalId,
              price: item.price,
              firstSeenAt: now,
              priceHistory: { create: { price: item.price, observedAt: now } },
            },
          });
          created += 1;
          continue;
        }
        const priceChanged = current.price !== item.price;
        await tx.externalProduct.update({
          where: { id: current.id },
          data: {
            ...fields,
            ...(priceChanged
              ? {
                  price: item.price,
                  previousPrice: current.price,
                  priceChangedAt: now,
                  priceHistory: { create: { price: item.price, observedAt: now } },
                }
              : {}),
            ...(current.status === "gone" ? { status: "new" } : {}),
          },
        });
        updated += 1;
      }

      // Lo que no apareció en esta revisión ya no está en el sitio.
      const seen = products.map((p) => p.externalId);
      const { count: gone } = await tx.externalProduct.updateMany({
        where: {
          source,
          externalId: { notIn: seen },
          status: { in: ["new", "reviewed"] },
        },
        data: { status: "gone" },
      });

      const result = {
        status: "ok" as const,
        found: products.length,
        created,
        updated,
        gone,
        rejected,
      };
      await tx.externalSyncRun.create({
        data: {
          source,
          startedAt: options.startedAt,
          finishedAt: now,
          status: "ok",
          found: result.found,
          created,
          updated,
          gone,
          error:
            rejected > 0 ? `${String(rejected)} ítems con datos incompletos se omitieron` : null,
        },
      });
      return result;
    },
    { timeout: 30_000 },
  );
}

/**
 * Registra una revisión que no se pudo completar. No marca nada como retirado:
 * si el sitio falló, no se sabe qué sigue publicado.
 */
export async function recordSyncFailure(
  prisma: Pick<PrismaClient, "externalSyncRun">,
  source: ExternalSource,
  status: Exclude<ExternalSyncStatus, "ok">,
  reason: string,
  options: { startedAt: Date; now?: Date },
): Promise<void> {
  await prisma.externalSyncRun.create({
    data: {
      source,
      startedAt: options.startedAt,
      finishedAt: options.now ?? new Date(),
      status,
      error: reason.replace(/\s+/g, " ").trim().slice(0, 500) || null,
    },
  });
}
