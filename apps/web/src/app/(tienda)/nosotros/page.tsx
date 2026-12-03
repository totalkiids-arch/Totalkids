import type { Metadata } from "next";

import { AboutScreen } from "@/features/home";

export const metadata: Metadata = {
  title: "Quiénes somos",
  description:
    "Total Kids es un taller de muebles infantiles de madera en Temuco: Montessori, Pikler y línea JUNJI para hogares, jardines, salas cuna y colegios. Proveedores del Estado vía ChileCompra.",
  alternates: { canonical: "/nosotros" },
};

export default function Page() {
  return <AboutScreen />;
}
