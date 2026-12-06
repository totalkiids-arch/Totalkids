import { z } from "zod";

import type { PrismaClient } from "../../lib/prisma.js";
import { EXTERNAL_SOURCES } from "./sources.js";
import { recordSyncFailure, syncSource, type SyncResult } from "./sync.js";

/**
 * Catálogo externo Línea JUNJI entregado como archivo: el equipo revisa los
 * sitios UNA vez (`catalog:scrape`) y guarda el resultado en
 * `data/catalogo-externo-junji.json`; en el servidor del cliente se carga con
 * `catalog:import`. Así la tienda no vuelve a consultar los sitios.
 */

export const SNAPSHOT_VERSION = 1;

/** Cuándo se revisó ese sitio (cada uno puede tener su fecha). */
const scrapedAt = z.iso.datetime({ offset: true });

const sourceResult = z.discriminatedUnion("status", [
  z.object({ status: z.literal("ok"), scrapedAt, products: z.array(z.unknown()) }),
  z.object({ status: z.enum(["error", "blocked"]), scrapedAt, error: z.string().max(500) }),
]);

export const snapshotSchema = z.object({
  version: z.literal(SNAPSHOT_VERSION),
  /** Última vez que se escribió el archivo (ISO 8601). */
  scrapedAt,
  sources: z.partialRecord(z.enum(EXTERNAL_SOURCES), sourceResult),
});

export type Snapshot = z.output<typeof snapshotSchema>;
export type SourceResult = z.output<typeof sourceResult>;

export function parseSnapshot(raw: unknown): Snapshot {
  const parsed = snapshotSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error("El archivo del catálogo externo no tiene el formato esperado");
  }
  return parsed.data;
}

export type ImportResult = Partial<
  Record<(typeof EXTERNAL_SOURCES)[number], SyncResult | { status: "error" | "blocked" }>
>;

/**
 * Carga el archivo en la base de datos con la fecha real de la revisión. Usa la
 * misma sincronización que una revisión en vivo: volver a cargarlo no duplica
 * nada y respeta lo que el Administrador ya descartó o pasó a su catálogo.
 */
export async function importSnapshot(
  prisma: Pick<PrismaClient, "$transaction" | "externalSyncRun">,
  snapshot: Snapshot,
): Promise<ImportResult> {
  const result: ImportResult = {};
  for (const source of EXTERNAL_SOURCES) {
    const data = snapshot.sources[source];
    if (!data) continue;
    const at = new Date(data.scrapedAt);
    if (data.status === "ok") {
      result[source] = await syncSource(prisma, source, data.products, { startedAt: at, now: at });
    } else {
      await recordSyncFailure(prisma, source, data.status, data.error, { startedAt: at, now: at });
      result[source] = { status: data.status };
    }
  }
  return result;
}
