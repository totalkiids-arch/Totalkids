import type { Metadata } from "next";

import { AdminSectionGate } from "@/features/auth";
import { HomeAdminScreen } from "@/features/home";

export const metadata: Metadata = { title: "Portada" };

export default async function Page({ searchParams }: PageProps<"/admin/portada">) {
  return (
    <AdminSectionGate section="portada">
      <HomeAdminScreen searchParams={await searchParams} />
    </AdminSectionGate>
  );
}
