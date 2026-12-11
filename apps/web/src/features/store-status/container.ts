// Raíz de composición de "store-status": conecta los puertos con sus adaptadores.
import type { StoreStatusAdmin, StoreStatusSource } from "./application/ports";
import { apiStoreStatusAdmin } from "./infrastructure/api-store-status-admin";
import { apiStoreStatusSource, STORE_STATUS_TAG } from "./infrastructure/api-store-status-source";

export const storeStatusAdmin: StoreStatusAdmin = apiStoreStatusAdmin;

const storeStatusSource: StoreStatusSource = apiStoreStatusSource;

/** Etiqueta de la caché del estado público (la invalida el panel al cambiarlo). */
export { STORE_STATUS_TAG };

/** Caso de uso: ¿la tienda recibe compras? Abierta si la API no responde. */
export function arePurchasesEnabled() {
  return storeStatusSource.purchasesEnabled();
}
