import { parseArgs } from "node:util";

import { loadEnv } from "../config/env.js";
import type { ExternalSource } from "../generated/prisma/enums.js";
import { createLogger } from "../lib/logger.js";
import { createPrismaClient } from "../lib/prisma.js";
import { ADAPTERS } from "../services/external-catalog/adapters/index.js";
import { createPoliteFetcher } from "../services/external-catalog/fetcher.js";
import { runAdapter } from "../services/external-catalog/runner.js";
import {
  cleanScraped,
  EXTERNAL_SOURCES,
  SOURCE_INFO,
} from "../services/external-catalog/sources.js";

/**
 * Revisa a mano los sitios del catálogo externo Línea JUNJI:
 *
 *   pnpm --filter @totalkids/api catalog:sync                      # todos los sitios con adaptador
 *   pnpm --filter @totalkids/api catalog:sync --source clic_innova  # uno
 *   pnpm --filter @totalkids/api catalog:sync --dry-run             # solo muestra, no guarda (sin base de datos)
 *
 * Respeta robots.txt y espera 3 s entre páginas: una revisión toma unos minutos.
 */

const { values } = parseArgs({
  options: {
    source: { type: "string", multiple: true },
    "dry-run": { type: "boolean", default: false },
  },
});

const requested = (values.source ?? []).flatMap((s) => s.split(","));
for (const s of requested) {
  if (!(EXTERNAL_SOURCES as readonly string[]).includes(s)) {
    console.error(`Sitio desconocido: ${s}. Opciones: ${EXTERNAL_SOURCES.join(", ")}`);
    process.exit(1);
  }
}
const sources = (requested.length > 0 ? requested : EXTERNAL_SOURCES) as ExternalSource[];
const adapters = sources.flatMap((s) => {
  const adapter = ADAPTERS[s];
  if (!adapter) console.warn(`${SOURCE_INFO[s].label}: todavía no tiene adaptador.`);
  return adapter ? [adapter] : [];
});

const fetcher = createPoliteFetcher();

if (values["dry-run"]) {
  // Sin base de datos: muestra lo que se guardaría.
  for (const adapter of adapters) {
    const label = SOURCE_INFO[adapter.source].label;
    try {
      const { products, rejected } = cleanScraped(adapter.source, await adapter.collect(fetcher));
      console.log(
        `\n${label}: ${String(products.length)} muebles JUNJI (${String(rejected)} omitidos)`,
      );
      console.table(
        products.map((p) => ({
          nombre: p.name.slice(0, 48),
          precio: p.price ?? "a cotizar",
          medidas: (p.dimensions ?? "").slice(0, 40),
        })),
      );
    } catch (err) {
      console.log(
        `\n${label}: no se pudo revisar (${err instanceof Error ? err.message : "error"})`,
      );
    }
  }
} else {
  const env = loadEnv();
  const logger = createLogger(env.LOG_LEVEL, env.NODE_ENV === "development");
  const prisma = createPrismaClient(env.DATABASE_URL);
  try {
    for (const adapter of adapters) await runAdapter(prisma, adapter, fetcher, logger);
  } finally {
    await prisma.$disconnect();
  }
}
