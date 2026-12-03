import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { TEXT_ACTION } from "@/shared/ui/admin/data-table";
import { LiveNotice } from "@/shared/ui/admin/notice";
import { AdminPageHeading } from "@/shared/ui/admin/page-heading";
import { AdminMuted, AdminPanel } from "@/shared/ui/admin/panel";
import { StatusBadge } from "@/shared/ui/admin/status-badge";

import { workAdmin } from "../container";
import {
  ORDER_MAX,
  PHOTOS_MAX,
  photosLeft,
  WORK_STATUS_LABEL,
  workStatus,
  type Work,
} from "../domain/work";
import { PhotoAltForm } from "./photo-alt-form";
import { PhotoUploader } from "./photo-uploader";
import { deleteWorkPhotoAction, moveWorkPhotoAction, toggleWorkAction } from "./work-actions";
import { WorkForm } from "./work-form";
import { optimizable } from "./work-thumb";

type Params = Record<string, string | string[] | undefined>;

const param = (params: Params, name: string) => {
  const value = params[name];
  return (Array.isArray(value) ? value[0] : value) ?? "";
};

function noticeFor(params: Params): { message: string; tone: "success" | "warning" } | null {
  const count = Number(param(params, "subidas")) || 0;
  const photos = `${String(count)} foto${count === 1 ? "" : "s"}`;
  switch (param(params, "aviso")) {
    case "creado":
      return { message: "Trabajo creado. Ahora agrega sus fotos.", tone: "success" };
    case "guardado":
      return { message: "Cambios guardados.", tone: "success" };
    case "activado":
      return { message: "Trabajo activado.", tone: "success" };
    case "desactivado":
      return { message: "Trabajo desactivado: ya no se muestra en el inicio.", tone: "success" };
    case "fotos-subidas":
      return { message: `${photos} subida${count === 1 ? "" : "s"}.`, tone: "success" };
    case "foto-error":
      return {
        message: `${count > 0 ? `Se subieron ${photos}, pero` : "No se pudo subir la foto:"} ${param(params, "detalle") || "revisa el archivo y su descripción."}`,
        tone: "warning",
      };
    case "sin-archivo":
      return { message: "Elige al menos una foto para subir.", tone: "warning" };
    case "foto-ordenada":
      return { message: "Orden de las fotos actualizado.", tone: "success" };
    case "foto-no-ordenada":
      return { message: "No se pudo mover la foto: la lista cambió.", tone: "warning" };
    case "foto-eliminada":
      return { message: "Foto eliminada.", tone: "success" };
    case "foto-no-existe":
      return { message: "Esa foto ya no existe.", tone: "warning" };
    case "error":
      return {
        message:
          "No pudimos completar el cambio. Revisa tu sesión o intenta de nuevo en unos minutos.",
        tone: "warning",
      };
    default:
      return null;
  }
}

/**
 * Panel administrativo · Crear / editar un trabajo realizado. Sin workId crea
 * uno nuevo (después se agregan las fotos); un id inexistente responde 404.
 */
export async function WorkEditorScreen({
  workId,
  searchParams = {},
}: {
  workId?: string;
  searchParams?: Params;
}) {
  const [work, all] = await Promise.all([
    workId ? workAdmin.get(workId) : Promise.resolve(null),
    workId ? Promise.resolve([]) : workAdmin.list(),
  ]);
  if (workId && !work) notFound();
  const nextOrder = Math.min(ORDER_MAX, Math.max(0, ...all.map((w) => w.order)) + 1);
  const notice = noticeFor(searchParams);

  return (
    <>
      <AdminPageHeading
        crumb={
          <>
            <Link
              href="/admin/trabajos"
              className="text-brand-blue underline-offset-4 hover:underline"
            >
              Trabajos realizados
            </Link>{" "}
            / <span aria-current="page">{work ? "Editar" : "Nuevo"}</span>
          </>
        }
        title={work ? work.title : "Nuevo trabajo"}
        description={
          work
            ? "Edita los datos y las fotos. Los cambios se ven en el inicio de inmediato."
            : "Primero guarda los datos; después podrás agregar hasta 8 fotos."
        }
      />
      {notice ? <LiveNotice message={notice.message} tone={notice.tone} /> : null}

      <AdminPanel title="Datos del trabajo" actions={work ? <StatusLine work={work} /> : undefined}>
        <WorkForm key={work?.id ?? "nuevo"} editing={work} nextOrder={nextOrder} />
      </AdminPanel>

      {work ? (
        <AdminPanel
          id="fotos"
          title={`Fotos (${String(work.photos.length)} de ${String(PHOTOS_MAX)})`}
          description="La primera es la foto de su diapositiva en el carrusel del inicio. La galería («Ver fotos») las muestra en este orden."
        >
          <PhotoList work={work} />
          <div className="mt-6 border-t border-border pt-6">
            <PhotoUploader workId={work.id} left={photosLeft(work)} />
          </div>
        </AdminPanel>
      ) : null}
    </>
  );
}

function StatusLine({ work }: { work: Work }) {
  const status = workStatus(work);
  return (
    <span className="flex flex-wrap items-center gap-2">
      <StatusBadge
        tone={status === "visible" ? "green" : status === "inactive" ? "red" : "neutral"}
      >
        {WORK_STATUS_LABEL[status]}
      </StatusBadge>
      <form action={toggleWorkAction}>
        <input type="hidden" name="id" value={work.id} />
        <input type="hidden" name="active" value={work.active ? "0" : "1"} />
        <input type="hidden" name="from" value="ficha" />
        <button type="submit" className={TEXT_ACTION}>
          {work.active ? "Desactivar" : "Activar"}
        </button>
      </form>
    </span>
  );
}

function PhotoList({ work }: { work: Work }) {
  if (work.photos.length === 0) {
    return (
      <AdminMuted>
        Este trabajo aún no tiene fotos: no se muestra en la tienda hasta que tenga al menos una.
      </AdminMuted>
    );
  }
  return (
    <ol className="flex flex-col gap-5">
      {work.photos.map((photo, index) => (
        <li
          key={photo.id}
          className="grid gap-4 border-b border-border pb-5 last:border-b-0 last:pb-0 sm:grid-cols-[12rem_1fr]"
        >
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-cream sm:w-48">
            <Image
              src={photo.src}
              alt={photo.alt}
              fill
              sizes="(min-width: 640px) 192px, 100vw"
              unoptimized={!optimizable(photo.src)}
              className="object-cover"
            />
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <p className="text-sm font-extrabold">
              Foto {index + 1}
              {index === 0 ? " · portada" : ""}
            </p>
            <PhotoAltForm
              workId={work.id}
              photoId={photo.id}
              alt={photo.alt}
              position={index + 1}
            />
            <div className="flex flex-wrap items-center gap-1">
              {index > 0 ? (
                <form action={moveWorkPhotoAction}>
                  <input type="hidden" name="workId" value={work.id} />
                  <input type="hidden" name="photoId" value={photo.id} />
                  <input type="hidden" name="direction" value="up" />
                  <button
                    type="submit"
                    className={TEXT_ACTION}
                    aria-label={`Subir la foto ${String(index + 1)} un lugar`}
                  >
                    Subir
                  </button>
                </form>
              ) : null}
              {index < work.photos.length - 1 ? (
                <form action={moveWorkPhotoAction}>
                  <input type="hidden" name="workId" value={work.id} />
                  <input type="hidden" name="photoId" value={photo.id} />
                  <input type="hidden" name="direction" value="down" />
                  <button
                    type="submit"
                    className={TEXT_ACTION}
                    aria-label={`Bajar la foto ${String(index + 1)} un lugar`}
                  >
                    Bajar
                  </button>
                </form>
              ) : null}
              <form action={deleteWorkPhotoAction}>
                <input type="hidden" name="workId" value={work.id} />
                <input type="hidden" name="photoId" value={photo.id} />
                <button
                  type="submit"
                  className={`${TEXT_ACTION} text-brand-red`}
                  aria-label={`Eliminar la foto ${String(index + 1)}`}
                >
                  Eliminar
                </button>
              </form>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
