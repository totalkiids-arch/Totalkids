import type { Metadata } from "next";

import { AdminSectionGate } from "@/features/auth";
import { getPageViews, MonitoringScreen } from "@/features/monitoring";

export const metadata: Metadata = { title: "Monitoreo" };

/**
 * Vistas y visitas de la tienda del período en la URL (?dias=7|30|90 o
 * ?desde=&hasta=), agrupadas por ?agrupar=dia|semana|mes, y los productos más
 * comprados. Los calcula la API (solo Administrador).
 */
export default async function Page({ searchParams }: PageProps<"/admin/monitoreo">) {
  const params = await searchParams;
  return (
    <AdminSectionGate section="monitoreo">
      <Monitoring params={params} />
    </AdminSectionGate>
  );
}

/** Dentro de la compuerta: el Operador no llega a pedir los datos a la API. */
async function Monitoring({ params }: { params: Record<string, string | string[] | undefined> }) {
  const { report, topProducts, grouping, error } = await getPageViews(params);
  return (
    <MonitoringScreen report={report} topProducts={topProducts} grouping={grouping} error={error} />
  );
}
