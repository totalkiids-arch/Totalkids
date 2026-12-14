import type { Route } from "next";
import Link from "next/link";

import { CellTitle, DataTable, TEXT_ACTION } from "@/shared/ui/admin/data-table";
import { LiveNotice } from "@/shared/ui/admin/notice";
import { AdminPageHeading } from "@/shared/ui/admin/page-heading";
import { AdminMuted, AdminPanel } from "@/shared/ui/admin/panel";
import { StatusBadge, type StatusTone } from "@/shared/ui/admin/status-badge";
import { Button, ButtonLink, buttonClasses } from "@/shared/ui/button";
import { PlusIcon } from "@/shared/ui/icons";

import { workAdmin } from "../container";
import {
  ABOUT_WORKS_LIMIT,
  HOME_WORKS_LIMIT,
  PHOTOS_MAX,
  WORK_STATUS_LABEL,
  workStatus,
  type WorkStatus,
} from "../domain/work";
import { deleteWorkAction, moveWorkAction, toggleWorkAction } from "./work-actions";
import { WorkThumb } from "./work-thumb";

type Params = Record<string, string | string[] | undefined>;

const param = (params: Params, name: string) => {
  const value = params[name];
  return (Array.isArray(value) ? value[0] : value) ?? "";
};

const NOTICES: Record<string, { message: string; tone: "success" | "warning" }> = {
  activado: { message: "Trabajo activado.", tone: "success" },
  desactivado: { message: "Trabajo desactivado: ya no se muestra en el inicio.", tone: "success" },
  ordenado: { message: "Orden actualizado.", tone: "success" },
  "no-ordenado": {
    message: "No se pudo mover: la lista cambió. Revisa el orden e intenta de nuevo.",
    tone: "warning",
  },
  eliminado: { message: "Trabajo eliminado, con sus fotos.", tone: "success" },
  "no-existe": { message: "Ese trabajo ya no existe.", tone: "warning" },
  error: {
    message: "No pudimos completar el cambio. Revisa tu sesión o intenta de nuevo en unos minutos.",
    tone: "warning",
  },
};

const STATUS_TONE: Record<WorkStatus, StatusTone> = {
  visible: "green",
  "no-photos": "neutral",
  inactive: "red",
};

const enc = encodeURIComponent;

/** Panel administrativo · Trabajos realizados (solo Administrador). */
export async function WorksScreen({ searchParams = {} }: { searchParams?: Params }) {
  const works = await workAdmin.list();
  const visible = works.filter((w) => w.visible);
  const deleting = works.find((w) => w.id === param(searchParams, "eliminar")) ?? null;
  const notice = NOTICES[param(searchParams, "aviso")];

  return (
    <>
      <AdminPageHeading
        title="Trabajos realizados"
        description="Fotos de salas, jardines y dormitorios que ya entregaron. Los primeros se muestran como diapositivas del carrusel principal del inicio de la tienda."
        actions={
          <ButtonLink href="/admin/trabajos/nuevo">
            <PlusIcon size={18} />
            Agregar trabajo
          </ButtonLink>
        }
      />
      {notice ? <LiveNotice message={notice.message} tone={notice.tone} /> : null}
      {deleting ? (
        <AdminPanel id="eliminar" title={`¿Eliminar «${deleting.title}»?`}>
          <AdminMuted>
            Se eliminan el trabajo y sus {deleting.photos.length} foto
            {deleting.photos.length === 1 ? "" : "s"}, también los archivos. No se puede deshacer;
            si solo quieres ocultarlo, desactívalo.
          </AdminMuted>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <form action={deleteWorkAction}>
              <input type="hidden" name="id" value={deleting.id} />
              <Button type="submit" variant="danger">
                Eliminar trabajo
              </Button>
            </form>
            <Link href="/admin/trabajos" className={buttonClasses({ variant: "outline" })}>
              Cancelar
            </Link>
          </div>
        </AdminPanel>
      ) : null}

      <AdminPanel
        flush
        title="Trabajos"
        description={`${visible.length} de ${works.length} visible${works.length === 1 ? "" : "s"} en la tienda (activos y con fotos). El inicio muestra los primeros ${HOME_WORKS_LIMIT}, en este orden, como diapositivas del carrusel principal, y «Quiénes somos» hasta ${ABOUT_WORKS_LIMIT}.`}
      >
        <DataTable
          caption="Trabajos realizados"
          columns={[
            { key: "work", label: "Trabajo" },
            { key: "commune", label: "Comuna" },
            { key: "photos", label: "Fotos", align: "end" },
            { key: "status", label: "Estado" },
            { key: "actions", label: "Acciones" },
          ]}
          rows={works.map((work, index) => {
            const status = workStatus(work);
            return {
              key: work.id,
              cells: {
                work: (
                  <span className="flex items-center gap-3">
                    <WorkThumb photo={work.photos[0] ?? null} />
                    <CellTitle title={work.title} meta={`Orden ${work.order}`} />
                  </span>
                ),
                commune: work.commune ?? <span className="text-text-secondary">—</span>,
                photos: `${work.photos.length} de ${PHOTOS_MAX}`,
                status: (
                  <StatusBadge tone={STATUS_TONE[status]}>{WORK_STATUS_LABEL[status]}</StatusBadge>
                ),
                actions: (
                  <span className="flex flex-wrap items-center gap-1">
                    <Link
                      href={`/admin/trabajos/${enc(work.id)}` as Route}
                      className={TEXT_ACTION}
                      aria-label={`Editar ${work.title}`}
                    >
                      Editar
                    </Link>
                    <form action={toggleWorkAction}>
                      <input type="hidden" name="id" value={work.id} />
                      <input type="hidden" name="active" value={work.active ? "0" : "1"} />
                      <input type="hidden" name="from" value="lista" />
                      <button
                        type="submit"
                        className={TEXT_ACTION}
                        aria-label={`${work.active ? "Desactivar" : "Activar"} ${work.title}`}
                      >
                        {work.active ? "Desactivar" : "Activar"}
                      </button>
                    </form>
                    {index > 0 ? (
                      <form action={moveWorkAction}>
                        <input type="hidden" name="id" value={work.id} />
                        <input type="hidden" name="direction" value="up" />
                        <button
                          type="submit"
                          className={TEXT_ACTION}
                          aria-label={`Subir ${work.title} un lugar`}
                        >
                          Subir
                        </button>
                      </form>
                    ) : null}
                    {index < works.length - 1 ? (
                      <form action={moveWorkAction}>
                        <input type="hidden" name="id" value={work.id} />
                        <input type="hidden" name="direction" value="down" />
                        <button
                          type="submit"
                          className={TEXT_ACTION}
                          aria-label={`Bajar ${work.title} un lugar`}
                        >
                          Bajar
                        </button>
                      </form>
                    ) : null}
                    <Link
                      href={`/admin/trabajos?eliminar=${enc(work.id)}#eliminar` as Route}
                      className={TEXT_ACTION}
                      aria-label={`Eliminar ${work.title}`}
                    >
                      Eliminar
                    </Link>
                  </span>
                ),
              },
            };
          })}
          empty="Todavía no hay trabajos. Agrega el primero."
          footer={`${works.length} trabajo${works.length === 1 ? "" : "s"}`}
        />
      </AdminPanel>
    </>
  );
}
