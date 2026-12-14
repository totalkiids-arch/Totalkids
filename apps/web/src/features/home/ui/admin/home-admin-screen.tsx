import type { Route } from "next";
import Image from "next/image";

import { LiveNotice } from "@/shared/ui/admin/notice";
import { AdminPageHeading } from "@/shared/ui/admin/page-heading";
import { AdminMuted, AdminPanel } from "@/shared/ui/admin/panel";
import { Button, ButtonLink } from "@/shared/ui/button";

import { homeAdmin } from "../../container";
import {
  HOME_SLIDES_MAX,
  SLIDE_ILLUSTRATION_LABEL,
  SLIDE_TINT_CLASS,
  type HomeSlide,
} from "../../domain/home-slide";
import {
  deleteSlideAction,
  removeSlideImageAction,
  setWorkshopMapAction,
  toggleSlideAction,
} from "./home-actions";
import { SlideForm } from "./slide-form";
import { SlideImageForm } from "./slide-image-form";

type Params = Record<string, string | string[] | undefined>;
const param = (params: Params, name: string) => {
  const value = params[name];
  return (Array.isArray(value) ? value[0] : value) ?? "";
};

const NOTICES: Record<string, { message: string; tone: "success" | "warning" }> = {
  creada: { message: "Diapositiva creada. Ya puedes subirle una foto.", tone: "success" },
  visible: { message: "La diapositiva vuelve a verse en la portada.", tone: "success" },
  oculta: { message: "Diapositiva oculta: ya no sale en la portada.", tone: "success" },
  eliminada: { message: "Diapositiva eliminada.", tone: "success" },
  "foto-guardada": { message: "Foto guardada.", tone: "success" },
  "foto-quitada": {
    message: "Foto quitada: la diapositiva muestra su animalito.",
    tone: "success",
  },
  "mapa-visible": { message: "El mapa del taller se muestra en la portada.", tone: "success" },
  "mapa-oculto": { message: "El mapa del taller ya no se muestra en la portada.", tone: "success" },
  "sin-permiso": { message: "Tu rol no puede modificar la portada.", tone: "warning" },
  error: {
    message: "No pudimos guardar el cambio. Recarga la página e intenta de nuevo.",
    tone: "warning",
  },
};

/**
 * Panel · Portada: las diapositivas del carrusel del inicio (textos, botones,
 * color, foto o animalito, orden y visibilidad) y el mapa «Visítanos en
 * nuestro taller». Los cambios se ven de inmediato en la tienda.
 */
export async function HomeAdminScreen({ searchParams = {} }: { searchParams?: Params }) {
  const home = await homeAdmin.get();
  const notice = NOTICES[param(searchParams, "aviso")];
  const nextOrder = Math.min(99, Math.max(0, ...home.slides.map((s) => s.sortOrder)) + 1);
  const visible = home.slides.filter((s) => s.active).length;
  const deleting = home.slides.find((s) => s.id === param(searchParams, "eliminar")) ?? null;

  return (
    <>
      <AdminPageHeading
        title="Portada"
        description="Edita el carrusel del inicio y elige si se muestra el mapa del taller."
      />
      {notice ? <LiveNotice message={notice.message} tone={notice.tone} /> : null}

      {deleting ? (
        <AdminPanel
          id="eliminar"
          title={`¿Eliminar «${deleting.title} ${deleting.highlight}»?`}
          description="Se borra también su foto. Si solo quieres sacarla un tiempo, mejor ocúltala."
        >
          <div className="flex flex-wrap gap-3">
            <form action={deleteSlideAction}>
              <input type="hidden" name="id" value={deleting.id} />
              <Button type="submit" variant="danger">
                Eliminar diapositiva
              </Button>
            </form>
            <ButtonLink href={"/admin/portada" as Route} variant="outline">
              Cancelar
            </ButtonLink>
          </div>
        </AdminPanel>
      ) : null}

      <AdminPanel
        title="Mapa «Visítanos en nuestro taller»"
        description={
          home.showWorkshopMap
            ? "Se muestra al final de la portada, con la dirección, el horario y Google Maps."
            : "Oculto: la portada no muestra la sección del taller."
        }
        actions={
          <form action={setWorkshopMapAction}>
            <input type="hidden" name="mapa" value={home.showWorkshopMap ? "ocultar" : "mostrar"} />
            <Button type="submit" variant={home.showWorkshopMap ? "outline" : "primary"}>
              {home.showWorkshopMap ? "Ocultar mapa" : "Mostrar mapa"}
            </Button>
          </form>
        }
      >
        <p className="flex items-center gap-2 text-sm font-bold">
          <span
            aria-hidden
            className={`inline-block size-3 rounded-full ${home.showWorkshopMap ? "bg-brand-green" : "bg-text-secondary"}`}
          />
          {home.showWorkshopMap ? "Visible en la portada" : "Oculto"}
        </p>
      </AdminPanel>

      <AdminMuted>
        {home.slides.length === 0
          ? "No hay diapositivas: la portada muestra las de siempre hasta que crees una."
          : visible === 0
            ? "Todas están ocultas: la portada muestra las de siempre hasta que actives una."
            : `${String(visible)} de ${String(home.slides.length)} diapositivas visibles, en orden de menor a mayor.`}
      </AdminMuted>

      <div className="mt-4 flex flex-col">
        {home.slides.map((slide, index) => (
          <SlidePanel key={slide.id} slide={slide} position={index + 1} />
        ))}
      </div>

      {home.slides.length < HOME_SLIDES_MAX ? (
        <AdminPanel
          id="nueva"
          title="Nueva diapositiva"
          description="Después de crearla puedes subirle una foto."
        >
          <SlideForm slide={null} nextOrder={nextOrder} />
        </AdminPanel>
      ) : (
        <AdminMuted>
          Llegaste al máximo de {HOME_SLIDES_MAX} diapositivas. Elimina una para crear otra.
        </AdminMuted>
      )}
    </>
  );
}

function SlidePanel({ slide, position }: { slide: HomeSlide; position: number }) {
  const tint = SLIDE_TINT_CLASS[slide.tint];
  return (
    <AdminPanel
      id={`diapositiva-${slide.id}`}
      title={
        <span className="flex flex-wrap items-center gap-3">
          {position}. {slide.title} {slide.highlight}
          <span
            className={`rounded-full px-3 py-1 text-sm font-extrabold ${slide.active ? "bg-soft-green text-brand-green" : "bg-background text-text-secondary"}`}
          >
            {slide.active ? "Visible" : "Oculta"}
          </span>
        </span>
      }
      actions={
        <>
          <form action={toggleSlideAction}>
            <input type="hidden" name="id" value={slide.id} />
            <input type="hidden" name="active" value={slide.active ? "0" : "1"} />
            <Button type="submit" variant="outline">
              {slide.active ? "Ocultar" : "Mostrar"}
            </Button>
          </form>
          <ButtonLink
            href={`/admin/portada?eliminar=${encodeURIComponent(slide.id)}#eliminar` as Route}
            variant="ghost"
            aria-label={`Eliminar ${slide.title} ${slide.highlight}`}
          >
            Eliminar
          </ButtonLink>
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <SlideForm slide={slide} nextOrder={slide.sortOrder} />
        <div className="flex flex-col gap-4">
          <div className={`rounded-xl p-4 ${tint.background}`}>
            {slide.image ? (
              <Image
                src={slide.image.src}
                alt={slide.image.alt}
                width={slide.image.width ?? 800}
                height={slide.image.height ?? 600}
                sizes="320px"
                unoptimized={!slide.image.src.startsWith("/")}
                className="h-auto w-full rounded-lg"
              />
            ) : (
              <p className="text-sm font-bold">
                {slide.illustration
                  ? `Sin foto: se muestra «${SLIDE_ILLUSTRATION_LABEL[slide.illustration]}».`
                  : "Sin foto ni animalito: la diapositiva es solo texto."}
              </p>
            )}
          </div>
          {slide.image ? (
            <form action={removeSlideImageAction}>
              <input type="hidden" name="id" value={slide.id} />
              <Button type="submit" variant="ghost">
                Quitar foto
              </Button>
            </form>
          ) : null}
          <SlideImageForm slideId={slide.id} currentAlt={slide.image?.alt ?? ""} />
        </div>
      </div>
    </AdminPanel>
  );
}
