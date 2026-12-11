/**
 * Puerto: pausar o reactivar las compras desde el panel (GET y PUT
 * /admin/store-status, solo Administrador). Pausadas, la tienda queda solo
 * para ver productos.
 */
export interface StoreStatusAdmin {
  get(): Promise<boolean>;
  set(purchasesEnabled: boolean): Promise<boolean>;
}

/**
 * Puerto: si la tienda recibe compras (GET /store-status, sin sesión). Si la
 * API no responde se asume que sí: la API igual rechaza la compra si están
 * pausadas.
 */
export interface StoreStatusSource {
  purchasesEnabled(): Promise<boolean>;
}
