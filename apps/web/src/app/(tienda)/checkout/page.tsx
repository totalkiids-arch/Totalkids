import type { Metadata } from "next";

import { CheckoutDetailsScreen } from "@/features/checkout";
import { getPurchaseStatus, PurchasesPausedNotice } from "@/features/purchases";

// Datos personales del comprador: no se indexa (RNF-10).
export const metadata: Metadata = {
  title: "Datos y facturación",
  robots: { index: false, follow: false },
};

export default async function Page() {
  const purchases = await getPurchaseStatus();
  // Con las compras pausadas no se piden datos: la API igual rechazaría el pedido.
  if (!purchases.enabled) {
    return (
      <section aria-label="Compras pausadas" className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <PurchasesPausedNotice message={purchases.message} />
      </section>
    );
  }
  return <CheckoutDetailsScreen />;
}
