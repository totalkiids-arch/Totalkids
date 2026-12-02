import type { Metadata } from "next";

import { AdminSectionGate } from "@/features/auth";
import { WorkEditorScreen } from "@/features/works";

export const metadata: Metadata = { title: "Editar trabajo realizado" };

export default async function Page({ params, searchParams }: PageProps<"/admin/trabajos/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  return (
    <AdminSectionGate section="trabajos">
      <WorkEditorScreen workId={id} searchParams={query} />
    </AdminSectionGate>
  );
}
