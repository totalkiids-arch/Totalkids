// Raíz de composición de "external-catalog": conecta el puerto con su adaptador.
import type { ExternalCatalog } from "./application/ports";
import { apiExternalCatalog } from "./infrastructure/api-external-catalog";

export const externalCatalog: ExternalCatalog = apiExternalCatalog;
