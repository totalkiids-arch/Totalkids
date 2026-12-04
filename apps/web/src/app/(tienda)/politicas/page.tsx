import type { Metadata } from "next";

import { PoliciesScreen } from "@/features/content";

export const metadata: Metadata = {
  title: "Políticas",
  description:
    "Compra, pago, despacho y retiro, retracto de 10 días, garantía legal de 6 meses, boleta y factura, y privacidad en Total Kids.",
  alternates: { canonical: "/politicas" },
};

export default function Page() {
  return <PoliciesScreen />;
}
