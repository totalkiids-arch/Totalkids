import type { ExternalSyncStatus } from "../../generated/prisma/enums.js";
import type { Logger } from "../../lib/logger.js";
import type { PrismaClient } from "../../lib/prisma.js";
import type { Adapter } from "./adapters/types.js";
import { SourceBlockedError, type Fetcher } from "./fetcher.js";
import { SOURCE_INFO } from "./sources.js";
import { recordSyncFailure, syncSource, type SyncResult } from "./sync.js";

/**
 * Revisa un sitio con su adaptador y guarda el resultado. Un sitio que falla
 * o bloquea la lectura queda registrado (para el aviso del panel) y no afecta
 * a los demás.
 */
export interface SourceRun {
  source: Adapter["source"];
  status: ExternalSyncStatus;
  result?: SyncResult;
  error?: string;
}

export async function runAdapter(
  prisma: PrismaClient,
  adapter: Adapter,
  fetcher: Fetcher,
  logger: Logger,
  now: () => Date = () => new Date(),
): Promise<SourceRun> {
  const startedAt = now();
  const label = SOURCE_INFO[adapter.source].label;
  try {
    const items = await adapter.collect(fetcher);
    const result = await syncSource(prisma, adapter.source, items, { startedAt, now: now() });
    logger.info({ source: adapter.source, ...result }, `Catálogo externo: ${label} revisado`);
    return {
      source: adapter.source,
      status: result.status,
      result,
    };
  } catch (err) {
    const blocked = err instanceof SourceBlockedError;
    const status = blocked ? "blocked" : "error";
    // Solo el mensaje: nunca el cuerpo de la página ni datos de la respuesta.
    const message = err instanceof Error ? err.message : "Error desconocido";
    await recordSyncFailure(prisma, adapter.source, status, message, { startedAt, now: now() });
    logger.warn(
      { source: adapter.source, status, error: message },
      `Catálogo externo: ${label} no se pudo revisar`,
    );
    return { source: adapter.source, status, error: message };
  }
}
