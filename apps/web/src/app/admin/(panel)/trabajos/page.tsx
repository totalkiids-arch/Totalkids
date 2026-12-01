import type { Metadata } from "next";

import { AdminSectionGate } from "@/features/auth";
import { WorksScreen } from "@/features/works";

export const metadata: Metadata = { title: "Trabajos realizados" };

export default async function Page({ searchParams }: PageProps<"/admin/trabajos">) {
  return (
    <AdminSectionGate section="trabajos">
      <WorksScreen searchParams={await searchParams} />
    </AdminSectionGate>
  );
}
