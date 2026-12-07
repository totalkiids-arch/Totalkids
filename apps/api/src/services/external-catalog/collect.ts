import type { ExternalSource } from "../../generated/prisma/enums.js";
import { ADAPTERS } from "./adapters/index.js";
import { SourceBlockedError, type Fetcher } from "./fetcher.js";

/**
 * Lee un sitio con su adaptador. Lo usan el comando `catalog:scrape` y la
 * revisión pedida desde el panel (worker): un sitio que bloquea queda
 * «blocked», cualquier otra falla «error», sin lanzar.
 */
export type CollectOutcome =
  { status: "ok"; items: unknown[] } | { status: "blocked" | "error"; error: string };

export async function collectSource(
  source: ExternalSource,
  fetcher: Fetcher,
): Promise<CollectOutcome> {
  const adapter = ADAPTERS[source];
  if (!adapter) return { status: "error", error: "Este sitio no tiene adaptador." };
  try {
    return { status: "ok", items: await adapter.collect(fetcher) };
  } catch (err) {
    return {
      status: err instanceof SourceBlockedError ? "blocked" : "error",
      error: err instanceof Error ? err.message : "Error desconocido",
    };
  }
}
