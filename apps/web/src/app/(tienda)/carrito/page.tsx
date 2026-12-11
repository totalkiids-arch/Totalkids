import type { Metadata } from "next";

import { CartScreen } from "@/features/cart";
import { getPurchaseStatus, PurchasesPausedNotice } from "@/features/purchases";

// El carrito es personal: no se indexa (RNF-10).
export const metadata: Metadata = { title: "Carrito", robots: { index: false, follow: false } };

export default async function Page() {
  const purchases = await getPurchaseStatus();
  return (
    <>
      {purchases.enabled ? null : (
        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
          <PurchasesPausedNotice message={purchases.message} />
        </div>
      )}
      <CartScreen />
    </>
  );
}
