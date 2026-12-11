/**
 * Interruptor de compras en línea (GET /store-purchases, /admin/store-purchases).
 * Pausadas, la tienda no deja agregar al carrito ni pagar y muestra `message`.
 */
export interface PurchaseStatus {
  enabled: boolean;
  /** Aviso para los clientes mientras están pausadas. */
  message: string;
}

export interface AdminPurchaseStatus {
  enabled: boolean;
  /** Aviso propio del Administrador; null = se usa `defaultMessage`. */
  message: string | null;
  defaultMessage: string;
  updatedAt: string | null;
}

/** El mismo límite que la API. */
export const PAUSED_MESSAGE_MAX = 300;

/** Si la API no responde, la tienda sigue vendiendo: la API igual rechaza si están pausadas. */
export const PURCHASES_OPEN: PurchaseStatus = { enabled: true, message: "" };
