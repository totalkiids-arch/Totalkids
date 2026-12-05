import type { ExternalSource } from "../../../generated/prisma/enums.js";
import type { Fetcher } from "../fetcher.js";

/**
 * Un adaptador lee los muebles de Línea JUNJI de un sitio y los entrega en la
 * forma común (ScrapedProductInput). Solo usa el Fetcher, que aplica las reglas
 * de lectura responsable; la validación y el guardado los hace syncSource.
 */
export interface Adapter {
  source: ExternalSource;
  collect(fetcher: Fetcher): Promise<unknown[]>;
}
