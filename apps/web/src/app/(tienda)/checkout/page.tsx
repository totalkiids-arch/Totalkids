import type { Metadata } from "next";
import { connection } from "next/server";

import { CheckoutDetailsScreen } from "@/features/checkout";
import { getPurchaseStatus, PurchasesPausedNotice } from "@/features/purchases";

// Datos personales del comprador: no se indexa (RNF-10).
export const metadata: Metadata = {
  title: "Datos y facturación",
  robots: { index: false, follow: false },
};

export default async function Page() {
  // Siempre por visita: si el build se hace con las compras pausadas, la rama del
  // aviso no lee cookies y Next fijaría la página; al reanudar, regenerarla con
  // el carrito (cookies) fallaba con DYNAMIC_SERVER_USAGE y el checkout daba 500.
  await connection();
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
