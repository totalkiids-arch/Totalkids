import type { Metadata } from "next";

import { HomeScreen, OrganizationJsonLd } from "@/features/home";

export const metadata: Metadata = {
  // Título completo (sin la plantilla "| Total Kids"): la portada lleva las palabras clave.
  title: {
    absolute: "Total Kids | Muebles infantiles Montessori para hogares, jardines y colegios",
  },
  description:
    "Fabricamos muebles infantiles de madera: cunas, camas, mesas, sillas, mudadores y línea Montessori y Pikler para hogares, jardines infantiles y colegios. Proveedores del Estado vía ChileCompra.",
  alternates: { canonical: "/" },
};

export default function Page() {
  return (
    <>
      <OrganizationJsonLd />
      <HomeScreen />
    </>
  );
}
