import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";

import type { ExternalSource } from "../generated/prisma/enums.js";
import { ADAPTERS } from "../services/external-catalog/adapters/index.js";
import { createPoliteFetcher, SourceBlockedError } from "../services/external-catalog/fetcher.js";
import {
  parseSnapshot,
  SNAPSHOT_VERSION,
  type Snapshot,
  type SourceResult,
} from "../services/external-catalog/snapshot.js";
import {
  cleanScraped,
  EXTERNAL_SOURCES,
  SOURCE_INFO,
} from "../services/external-catalog/sources.js";

/**
 * Revisión ÚNICA de los sitios del catálogo externo Línea JUNJI, hecha por el
 * equipo (no por el cliente). Guarda el resultado en un archivo que luego se
 * carga en la base de datos con `catalog:import`. No usa la base de datos.
 *
 *   pnpm --filter @totalkids/api catalog:scrape                      # los 4 sitios
 *   pnpm --filter @totalkids/api catalog:scrape --source clic_innova  # uno (los demás quedan como estaban en el archivo)
 *
 * Respeta robots.txt y espera 3 s entre páginas: toma unos 3 minutos.
 */

const DEFAULT_OUT = "data/catalogo-externo-junji.json";

const { values } = parseArgs({
  options: {
    source: { type: "string", multiple: true },
    out: { type: "string", default: DEFAULT_OUT },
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

const out = resolve(values.out);
/** Con --source se actualiza solo ese sitio: los demás se conservan del archivo. */
async function previous(): Promise<Snapshot["sources"]> {
  if (requested.length === 0) return {};
  try {
    return parseSnapshot(JSON.parse(await readFile(out, "utf8"))).sources;
  } catch {
    return {};
  }
}

const fetcher = createPoliteFetcher();
const snapshot: Snapshot = {
  version: SNAPSHOT_VERSION,
  scrapedAt: new Date().toISOString(),
  sources: await previous(),
};

for (const source of sources) {
  const adapter = ADAPTERS[source];
  const label = SOURCE_INFO[source].label;
  if (!adapter) {
    console.warn(`${label}: no tiene adaptador.`);
    continue;
  }
  let result: SourceResult;
  const scrapedAt = new Date().toISOString();
  try {
    const { products, rejected } = cleanScraped(source, await adapter.collect(fetcher));
    result = { status: "ok", scrapedAt, products };
    console.log(`${label}: ${String(products.length)} muebles (${String(rejected)} omitidos)`);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    result = {
      status: err instanceof SourceBlockedError ? "blocked" : "error",
      scrapedAt,
      error: message,
    };
    console.log(`${label}: no se pudo revisar (${message})`);
  }
  snapshot.sources[source] = result;
}

await mkdir(dirname(out), { recursive: true });
await writeFile(out, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(`\nGuardado en ${out}`);
