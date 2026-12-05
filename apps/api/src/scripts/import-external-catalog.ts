import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";

import { loadEnv } from "../config/env.js";
import { createPrismaClient } from "../lib/prisma.js";
import { importSnapshot, parseSnapshot } from "../services/external-catalog/snapshot.js";
import { SOURCE_INFO } from "../services/external-catalog/sources.js";

/**
 * Carga en la base de datos el catálogo externo Línea JUNJI que el equipo
 * revisó y guardó con `catalog:scrape`. Se corre una vez en el servidor; no
 * consulta ningún sitio. Volver a correrlo no duplica nada.
 *
 *   pnpm --filter @totalkids/api catalog:import
 *   pnpm --filter @totalkids/api catalog:import --file otra/ruta.json
 */

const { values } = parseArgs({
  options: { file: { type: "string", default: "data/catalogo-externo-junji.json" } },
});

const env = loadEnv();
const prisma = createPrismaClient(env.DATABASE_URL);
try {
  const snapshot = parseSnapshot(JSON.parse(await readFile(resolve(values.file), "utf8")));
  const result = await importSnapshot(prisma, snapshot);
  console.log(`Catálogo externo revisado el ${snapshot.scrapedAt}:`);
  for (const [source, r] of Object.entries(result)) {
    const label = SOURCE_INFO[source as keyof typeof SOURCE_INFO].label;
    console.log(
      "found" in r
        ? `  ${label}: ${String(r.found)} muebles (${String(r.created)} nuevos, ${String(r.gone)} retirados)`
        : `  ${label}: sin datos (${r.status === "blocked" ? "el sitio no permitió la lectura" : "falló la revisión"})`,
    );
  }
} finally {
  await prisma.$disconnect();
}
