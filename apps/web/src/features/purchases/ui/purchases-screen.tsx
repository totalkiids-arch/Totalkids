import { LiveNotice } from "@/shared/ui/admin/notice";
import { AdminPageHeading } from "@/shared/ui/admin/page-heading";
import { AdminMuted, AdminPanel } from "@/shared/ui/admin/panel";
import { Button } from "@/shared/ui/button";
import { RadioGroup, TextareaField } from "@/shared/ui/form";

import { purchaseStatusAdmin } from "../container";
import { PAUSED_MESSAGE_MAX } from "../domain/purchase-status";
import { setPurchaseStatusAction } from "./purchase-actions";

type Params = Record<string, string | string[] | undefined>;
const param = (params: Params, name: string) => {
  const value = params[name];
  return (Array.isArray(value) ? value[0] : value) ?? "";
};

const NOTICES: Record<string, { message: string; tone: "success" | "warning" }> = {
  pausadas: {
    message: "Compras pausadas: la tienda ya no deja agregar al carrito ni pagar.",
    tone: "success",
  },
  reanudadas: { message: "Compras reanudadas: la tienda vuelve a vender.", tone: "success" },
  invalido: { message: "Revisa los datos del formulario.", tone: "warning" },
  error: {
    message: "No pudimos guardar el cambio. Revisa tu sesión o intenta de nuevo en unos minutos.",
    tone: "warning",
  },
};

const dateTime = new Intl.DateTimeFormat("es-CL", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "America/Santiago",
});

/** Panel administrativo · Pausar o reanudar las compras en línea. */
export async function PurchasesScreen({ searchParams = {} }: { searchParams?: Params }) {
  const status = await purchaseStatusAdmin.get();
  const notice = NOTICES[param(searchParams, "aviso")];

  return (
    <>
      <AdminPageHeading
        title="Compras en línea"
        description="Pausa la venta en la tienda cuando lo necesites (vacaciones, sin capacidad de fabricación) y reanúdala después."
      />
      {notice ? <LiveNotice message={notice.message} tone={notice.tone} /> : null}

      <AdminPanel
        title={
          <span className="flex items-center gap-3">
            Estado actual
            <span
              className={`rounded-full px-3 py-1 text-sm font-extrabold ${status.enabled ? "bg-soft-green text-brand-green" : "bg-soft-red text-brand-red-deep"}`}
            >
              {status.enabled ? "Habilitadas" : "Pausadas"}
            </span>
          </span>
        }
        description={
          status.enabled
            ? "Los clientes pueden agregar productos al carrito y pagar."
            : "Los clientes ven el catálogo y el aviso, pero no pueden agregar al carrito ni pagar. Los pedidos ya hechos siguen su curso."
        }
      >
        <form action={setPurchaseStatusAction} className="flex flex-col gap-5">
          <RadioGroup
            legend="Compras en la tienda"
            name="enabled"
            defaultValue={status.enabled ? "1" : "0"}
            variant="cards"
            options={[
              {
                value: "1",
                label: "Habilitadas",
                description: "La tienda vende con normalidad.",
              },
              {
                value: "0",
                label: "Pausadas",
                description: "Nadie puede agregar al carrito ni pagar. Se muestra el aviso.",
              },
            ]}
          />
          <TextareaField
            label="Aviso para los clientes mientras están pausadas"
            name="message"
            rows={3}
            maxLength={PAUSED_MESSAGE_MAX}
            defaultValue={status.message ?? ""}
            hint={`Opcional. Vacío: «${status.defaultMessage}»`}
          />
          {status.updatedAt ? (
            <AdminMuted>
              Último cambio de configuración: {dateTime.format(new Date(status.updatedAt))}.
            </AdminMuted>
          ) : null}
          <div>
            <Button type="submit">Guardar</Button>
          </div>
        </form>
      </AdminPanel>
    </>
  );
}
