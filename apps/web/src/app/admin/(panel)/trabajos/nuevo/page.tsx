import type { Metadata } from "next";

import { AdminSectionGate } from "@/features/auth";
import { WorkEditorScreen } from "@/features/works";

export const metadata: Metadata = { title: "Nuevo trabajo realizado" };

export default async function Page({ searchParams }: PageProps<"/admin/trabajos/nuevo">) {
  return (
    <AdminSectionGate section="trabajos">
      <WorkEditorScreen searchParams={await searchParams} />
    </AdminSectionGate>
  );
}
