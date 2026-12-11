// Raíz de composición de "purchases": conecta los puertos con sus adaptadores.
import type { PurchaseStatusAdmin, PurchaseStatusSource } from "./application/ports";
import { apiPurchaseStatusAdmin } from "./infrastructure/api-purchase-status-admin";
import {
  apiPurchaseStatusSource,
  PURCHASES_TAG,
} from "./infrastructure/api-purchase-status-source";

export const purchaseStatusAdmin: PurchaseStatusAdmin = apiPurchaseStatusAdmin;

const purchaseStatusSource: PurchaseStatusSource = apiPurchaseStatusSource;

/** Etiqueta de la caché del estado público (la invalida el panel al cambiarlo). */
export { PURCHASES_TAG };

/** Caso de uso: ¿se puede comprar en la tienda? Habilitadas si la API no responde. */
export function getPurchaseStatus() {
  return purchaseStatusSource.current();
}
