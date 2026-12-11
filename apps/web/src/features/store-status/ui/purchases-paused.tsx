import { ButtonLink } from "@/shared/ui/button";

export const PURCHASES_PAUSED_TEXT =
  "Por ahora no estamos recibiendo compras en la tienda. Puedes revisar los productos y escribirnos si te interesa alguno.";

/** Franja superior de la tienda mientras las compras están pausadas desde el panel. */
export function PurchasesPausedBanner() {
  return (
    <aside
      aria-label="Compras pausadas"
      className="bg-brand-navy px-4 py-2.5 text-center text-sm font-bold text-white"
    >
      {PURCHASES_PAUSED_TEXT}
    </aside>
  );
}

/** Reemplaza el carrito y el checkout mientras las compras están pausadas. */
export function PurchasesPausedNotice() {
  return (
    <section className="mx-auto flex max-w-2xl flex-col items-center gap-5 px-4 py-16 text-center sm:px-6">
      <h1 className="font-heading text-3xl font-extrabold">Compras pausadas</h1>
      <p className="text-lg text-text-body">{PURCHASES_PAUSED_TEXT}</p>
      <ButtonLink href="/catalogo" size="lg">
        Ver productos
      </ButtonLink>
    </section>
  );
}
