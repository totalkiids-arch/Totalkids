import type { Metadata } from "next";

import { AdminSectionGate } from "@/features/auth";
import { PurchasesScreen } from "@/features/purchases";

export const metadata: Metadata = { title: "Compras en línea" };

export default async function Page({ searchParams }: PageProps<"/admin/compras">) {
  return (
    <AdminSectionGate section="compras">
      <PurchasesScreen searchParams={await searchParams} />
    </AdminSectionGate>
  );
}
