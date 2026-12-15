import { redirect } from "next/navigation";

import { getAdminSession } from "@/features/auth";
import { downloadOrderDocument } from "@/features/orders";
import { canAccessSection } from "@/features/users";

/**
 * Descarga el PDF de la boleta o factura del pedido. Los Route Handlers no
 * pasan por el layout del panel: la sesión y el rol se verifican aquí, y la API
 * los vuelve a exigir.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/ingresar");
  if (!canAccessSection(session.role, "pedidos")) {
    return new Response("No autorizado", { status: 403 });
  }
  return downloadOrderDocument((await params).id);
}
