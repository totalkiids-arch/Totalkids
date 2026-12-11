import { attemptPanel, isPanelFailure } from "@/shared/lib/panel-errors";
import { LiveNotice } from "@/shared/ui/admin/notice";
import { AdminPanel } from "@/shared/ui/admin/panel";
import { Button } from "@/shared/ui/button";

import { storeStatusAdmin } from "../container";
import { setPurchasesEnabledAction } from "./store-status-actions";

const NOTICES = {
  abiertas: { tone: "success", text: "Listo: la tienda vuelve a recibir compras." },
  pausadas: {
    tone: "warning",
    text: "Listo: compras pausadas. La gente puede ver los productos, pero no comprar.",
  },
  error: { tone: "warning", text: "No pudimos guardar el cambio. Intenta de nuevo." },
} as const;

/**
 * Interruptor del Resumen (solo Administrador): pausa las compras y deja la
 * tienda como vitrina, o las reactiva. `notice` viene de `?compras=` tras guardar.
 */
export async function PurchasesTogglePanel({ notice }: { notice?: string }) {
  const enabled = await attemptPanel(() => storeStatusAdmin.get());
  const message = notice && notice in NOTICES ? NOTICES[notice as keyof typeof NOTICES] : null;

  if (isPanelFailure(enabled)) {
    return (
      <AdminPanel title="Compras en la tienda">
        <p className="text-sm text-text-secondary">{enabled.failed}</p>
      </AdminPanel>
    );
  }

  return (
    <AdminPanel
      id="compras"
      title="Compras en la tienda"
      description={
        enabled
          ? "La tienda está recibiendo compras con normalidad."
          : "Compras pausadas: la gente puede ver los productos, pero no agregarlos al carrito ni pagar."
      }
      actions={
        <form action={setPurchasesEnabledAction}>
          <input type="hidden" name="compras" value={enabled ? "pausar" : "abrir"} />
          <Button type="submit" variant={enabled ? "danger" : "primary"}>
            {enabled ? "Pausar compras" : "Reactivar compras"}
          </Button>
        </form>
      }
    >
      {message ? <LiveNotice tone={message.tone} message={message.text} /> : null}
      <p className="flex items-center gap-2 text-sm font-bold">
        <span
          aria-hidden
          className={`inline-block size-3 rounded-full ${enabled ? "bg-brand-green" : "bg-brand-red"}`}
        />
        {enabled ? "Compras abiertas" : "Compras pausadas (solo vitrina)"}
      </p>
    </AdminPanel>
  );
}
