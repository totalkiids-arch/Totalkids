import type { Metadata } from "next";

import { AdminSectionGate } from "@/features/auth";
import { ExternalCatalogScreen } from "@/features/external-catalog";

export const metadata: Metadata = { title: "Catálogo externo JUNJI" };

/** Muebles JUNJI de otros fabricantes como referencia interna (solo Administrador). */
export default async function Page({ searchParams }: PageProps<"/admin/catalogo-externo">) {
  return (
    <AdminSectionGate section="catalogo-externo">
      <ExternalCatalogScreen searchParams={await searchParams} />
    </AdminSectionGate>
  );
}
