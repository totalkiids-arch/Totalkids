import type { Route } from "next";
import Image from "next/image";

import { AdminMuted, AdminPanel } from "@/shared/ui/admin/panel";
import { Button, ButtonLink } from "@/shared/ui/button";

import { CLIENT_LOGOS_MAX, type ClientLogo } from "../../domain/client-logo";
import { AddClientForm, ClientEditForm } from "./client-forms";
import { deleteClientAction, toggleClientAction } from "./home-actions";

/**
 * Panel · Portada · «Nuestros clientes»: logos de las instituciones que
 * compran a Total Kids. Se muestran en el inicio y en /nosotros, por orden.
 */
export function ClientsAdmin({
  clients,
  deleting,
}: {
  clients: ClientLogo[];
  deleting: ClientLogo | null;
}) {
  const visible = clients.filter((c) => c.active).length;
  return (
    <AdminPanel
      id="clientes"
      title="Nuestros clientes"
      description="Logos de las instituciones que compran a Total Kids. Se ven en el inicio y en «Quiénes somos», de menor a mayor orden."
    >
      <div className="flex flex-col gap-6">
        {deleting ? (
          <div
            id="eliminar-cliente"
            className="flex flex-col gap-3 rounded-xl border-2 border-brand-red p-4"
          >
            <p className="font-extrabold">¿Eliminar «{deleting.name}»?</p>
            <p className="text-sm">
              Se borra también su logo. Si solo quieres sacarlo un tiempo, mejor ocúltalo.
            </p>
            <div className="flex flex-wrap gap-3">
              <form action={deleteClientAction}>
                <input type="hidden" name="id" value={deleting.id} />
                <Button type="submit" variant="danger">
                  Eliminar cliente
                </Button>
              </form>
              <ButtonLink href={"/admin/portada#clientes" as Route} variant="outline">
                Cancelar
              </ButtonLink>
            </div>
          </div>
        ) : null}

        <AdminMuted>
          {clients.length === 0
            ? "No hay clientes: la sección «Nuestros clientes» no se muestra hasta que agregues uno."
            : visible === 0
              ? "Todos están ocultos: la sección «Nuestros clientes» no se muestra."
              : `${String(visible)} de ${String(clients.length)} logos visibles.`}
        </AdminMuted>

        {clients.length > 0 ? (
          <ul className="grid gap-4 lg:grid-cols-2" aria-label="Clientes">
            {clients.map((client) => (
              <li
                key={client.id}
                id={`cliente-${client.id}`}
                className="flex flex-col gap-4 rounded-xl border-2 border-chip-border p-4"
              >
                <div className="flex flex-wrap items-center gap-4">
                  <div className="grid h-20 w-36 shrink-0 place-items-center rounded-lg bg-white p-2">
                    <Image
                      src={client.image.src}
                      alt={client.name}
                      width={client.image.width ?? 300}
                      height={client.image.height ?? 150}
                      sizes="144px"
                      unoptimized={!client.image.src.startsWith("/")}
                      className="max-h-16 w-auto object-contain"
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <p className="font-extrabold break-words">{client.name}</p>
                    <span
                      className={`w-fit rounded-full px-3 py-1 text-sm font-extrabold ${client.active ? "bg-soft-green text-brand-green" : "bg-background text-text-secondary"}`}
                    >
                      {client.active ? "Visible" : "Oculto"}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <form action={toggleClientAction}>
                      <input type="hidden" name="id" value={client.id} />
                      <input type="hidden" name="active" value={client.active ? "0" : "1"} />
                      <Button type="submit" variant="outline">
                        {client.active ? "Ocultar" : "Mostrar"}
                      </Button>
                    </form>
                    <ButtonLink
                      href={
                        `/admin/portada?eliminar-cliente=${encodeURIComponent(client.id)}#eliminar-cliente` as Route
                      }
                      variant="ghost"
                      aria-label={`Eliminar ${client.name}`}
                    >
                      Eliminar
                    </ButtonLink>
                  </div>
                </div>
                <ClientEditForm
                  key={`${client.id}-${client.name}-${String(client.sortOrder)}`}
                  client={client}
                />
              </li>
            ))}
          </ul>
        ) : null}

        {clients.length < CLIENT_LOGOS_MAX ? (
          <div id="nuevo-cliente" className="flex flex-col gap-3 rounded-xl bg-background p-4">
            <h3 className="text-lg font-extrabold">Agregar cliente</h3>
            <AddClientForm />
          </div>
        ) : (
          <AdminMuted>
            Llegaste al máximo de {CLIENT_LOGOS_MAX} clientes. Elimina uno para agregar otro.
          </AdminMuted>
        )}
      </div>
    </AdminPanel>
  );
}
