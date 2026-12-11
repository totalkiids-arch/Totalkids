import type { Metadata } from "next";

import { DashboardScreen } from "@/features/dashboard";

export const metadata: Metadata = { title: "Resumen" };

export default async function Page({ searchParams }: PageProps<"/admin">) {
  const { compras } = await searchParams;
  return <DashboardScreen purchasesNotice={typeof compras === "string" ? compras : undefined} />;
}
