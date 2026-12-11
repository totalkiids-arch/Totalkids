import type { Metadata } from "next";

import { FlowPaymentScreen } from "@/features/checkout";
import { arePurchasesEnabled, PurchasesPausedNotice } from "@/features/store-status";

// Datos personales del comprador: no se indexa (RNF-10).
export const metadata: Metadata = {
  title: "Pago Flow",
  robots: { index: false, follow: false },
};

export default async function Page() {
  // Compras pausadas desde el panel: solo vitrina.
  if (!(await arePurchasesEnabled())) return <PurchasesPausedNotice />;
  return <FlowPaymentScreen />;
}
