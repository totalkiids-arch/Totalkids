import type { AdminPurchaseStatus, PurchaseStatus } from "../domain/purchase-status";

/** Puerto: estado de las compras en el panel (solo Administrador). */
export interface PurchaseStatusAdmin {
  get(): Promise<AdminPurchaseStatus>;
  set(input: { enabled: boolean; message: string | null }): Promise<AdminPurchaseStatus>;
}

/** Puerto: estado que ve el público. Si la API no responde, compras habilitadas. */
export interface PurchaseStatusSource {
  current(): Promise<PurchaseStatus>;
}
