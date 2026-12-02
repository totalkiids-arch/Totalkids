import { formatClp } from "../domain/product";

/** Color del precio de oferta (ficha y tarjeta). AA sobre surface y soft-red. */
export const SALE_PRICE_COLOR = "text-brand-red-deep";

/** Precio anterior tachado; el tamaño lo define quien lo usa. */
export function OldPrice({ amount, className }: { amount: number | null; className: string }) {
  return (
    <s className={`${className} font-bold text-text-secondary`}>
      <span className="sr-only">Antes: </span>
      {formatClp(amount)}
    </s>
  );
}
