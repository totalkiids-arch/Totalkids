import type { Route } from "next";
import Image from "next/image";

import { LiveNotice } from "@/shared/ui/admin/notice";
import { AdminPageHeading } from "@/shared/ui/admin/page-heading";
import { AdminMuted, AdminPanel } from "@/shared/ui/admin/panel";
import { Button, ButtonLink } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/form";

import { homeAdmin } from "../../container";
import {
  formatSlidePrice,
  HOME_SLIDES_MAX,
  PRODUCT_SLIDES_MAX,
  SLIDE_ILLUSTRATION_LABEL,
  SLIDE_TINT_CLASS,
  slideHeading,
  type HomeSlide,
} from "../../domain/home-slide";
import {
  deleteSlideAction,
  removeSlideImageAction,
  setWorkshopMapAction,
  toggleSlideAction,
} from "./home-actions";
import { ClientsAdmin } from "./clients-admin";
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
  "cliente-agregado": {
    message: "Cliente agregado: su logo ya sale en la portada.",
    tone: "success",
  },
  "cliente-guardado": { message: "Cliente guardado.", tone: "success" },
  "cliente-visible": { message: "El logo vuelve a verse en «Nuestros clientes».", tone: "success" },
  "cliente-oculto": { message: "Logo oculto: ya no sale en «Nuestros clientes».", tone: "success" },
  "cliente-eliminado": { message: "Cliente eliminado.", tone: "success" },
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
  const [home, clients] = await Promise.all([homeAdmin.get(), homeAdmin.listClients()]);
  const notice = NOTICES[param(searchParams, "aviso")];
  const nextOrder = Math.min(99, Math.max(0, ...home.slides.map((s) => s.sortOrder)) + 1);
  const visible = home.slides.filter((s) => s.active).length;
  const visibleProducts = home.slides.filter((s) => s.active && s.product).length;
  // Buscador del alta de producto: todo en la URL (?buscar=&producto=), sin JavaScript.
  const q = param(searchParams, "buscar").trim().slice(0, 80);
  const options = q ? await homeAdmin.searchProducts(q) : [];
  const chosen = options.find((o) => o.id === param(searchParams, "producto")) ?? null;
  const deleting = home.slides.find((s) => s.id === param(searchParams, "eliminar")) ?? null;
  const deletingClient =
    clients.find((c) => c.id === param(searchParams, "eliminar-cliente")) ?? null;

  return (
    <>
      <AdminPageHeading
        title="Portada"
        description="Edita el carrusel del inicio, los logos de «Nuestros clientes» y elige si se muestra el mapa del taller."
      />
      <p className="mb-4">
        <ButtonLink href={"/admin/portada#clientes" as Route} variant="ghost">
          Ir a «Nuestros clientes» ({clients.length})
        </ButtonLink>
      </p>
      {notice ? <LiveNotice message={notice.message} tone={notice.tone} /> : null}

      {deleting ? (
        <AdminPanel
          id="eliminar"
          title={`¿Eliminar «${slideHeading(deleting)}»?`}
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
            : `${String(visible)} de ${String(home.slides.length)} diapositivas visibles, en orden de menor a mayor · ${String(visibleProducts)} de ${String(PRODUCT_SLIDES_MAX)} de producto.`}
      </AdminMuted>

      <div className="mt-4 flex flex-col">
        {home.slides.map((slide, index) => (
          <SlidePanel key={slide.id} slide={slide} position={index + 1} />
        ))}
      </div>

      {home.slides.length < HOME_SLIDES_MAX ? (
        <>
          <AdminPanel
            id="nueva"
            title="Nueva diapositiva de eslogan"
            description="Textos y botones propios. Después de crearla puedes subirle una foto."
          >
            <SlideForm slide={null} nextOrder={nextOrder} />
          </AdminPanel>
          <AdminPanel
            id="nuevo-producto"
            title="Nueva diapositiva de producto"
            description={`Muestra un producto del catálogo con su foto, nombre y precio. Hasta ${String(PRODUCT_SLIDES_MAX)} visibles a la vez.`}
          >
            <div className="flex flex-col gap-4">
              {visibleProducts >= PRODUCT_SLIDES_MAX ? (
                <AdminMuted>
                  Ya hay {PRODUCT_SLIDES_MAX} diapositivas de producto visibles: la nueva se puede
                  crear oculta (desmarca «Mostrar en la portada»).
                </AdminMuted>
              ) : null}
              <form method="get" action="/admin/portada" className="flex flex-wrap items-end gap-3">
                <TextField
                  label="Buscar producto"
                  name="buscar"
                  defaultValue={q}
                  maxLength={80}
                  hint="Nombre o SKU."
                />
                <Button type="submit" variant="outline">
                  Buscar
                </Button>
              </form>
              {q && options.length === 0 ? (
                <AdminMuted>No encontramos productos con «{q}».</AdminMuted>
              ) : null}
              {options.length > 0 ? (
                <ul className="flex flex-col gap-2" aria-label="Productos encontrados">
                  {options.map((o) => (
                    <li key={o.id}>
                      <ButtonLink
                        variant={o.id === chosen?.id ? "primary" : "ghost"}
                        aria-current={o.id === chosen?.id ? "true" : undefined}
                        href={
                          `/admin/portada?buscar=${encodeURIComponent(q)}&producto=${encodeURIComponent(o.id)}#nuevo-producto` as Route
                        }
                      >
                        {o.name} · {o.categoryName} ·{" "}
                        {o.price === null ? "Sin precio" : formatSlidePrice(o.price)}
                        {o.published ? "" : " · No publicado"}
                      </ButtonLink>
                    </li>
                  ))}
                </ul>
              ) : null}
              {chosen ? (
                <SlideForm key={chosen.id} slide={null} nextOrder={nextOrder} product={chosen} />
              ) : null}
            </div>
          </AdminPanel>
        </>
      ) : (
        <AdminMuted>
          Llegaste al máximo de {HOME_SLIDES_MAX} diapositivas. Elimina una para crear otra.
        </AdminMuted>
      )}

      <ClientsAdmin clients={clients} deleting={deletingClient} />
    </>
  );
}

function SlidePanel({ slide, position }: { slide: HomeSlide; position: number }) {
  const tint = SLIDE_TINT_CLASS[slide.tint];
  const preview = slide.image ?? slide.product?.image ?? null;
  return (
    <AdminPanel
      id={`diapositiva-${slide.id}`}
      title={
        <span className="flex flex-wrap items-center gap-3">
          {position}. {slideHeading(slide)}
          <span
            className={`rounded-full px-3 py-1 text-sm font-extrabold ${slide.product ? "bg-soft-blue text-brand-blue" : "bg-background text-text-secondary"}`}
          >
            {slide.product ? "Producto" : "Eslogan"}
          </span>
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
            aria-label={`Eliminar ${slideHeading(slide)}`}
          >
            Eliminar
          </ButtonLink>
        </>
      }
    >
      {slide.product && !slide.product.visible ? (
        <p className="mb-4 rounded-xl bg-soft-yellow p-4 text-sm font-bold">
          Oculta en la tienda: el producto no está publicado o está desactivado.
        </p>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <SlideForm slide={slide} nextOrder={slide.sortOrder} />
        <div className="flex flex-col gap-4">
          <div className={`rounded-xl p-4 ${tint.background}`}>
            {preview ? (
              <>
                <Image
                  src={preview.src}
                  alt={preview.alt}
                  width={preview.width ?? 800}
                  height={preview.height ?? 600}
                  sizes="320px"
                  unoptimized={!preview.src.startsWith("/")}
                  className="h-auto w-full rounded-lg"
                />
                {slide.image ? null : (
                  <p className="mt-2 text-sm font-bold">
                    Sin foto propia: se usa la foto del producto.
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm font-bold">
                {slide.product ? "Sin foto propia y el producto no tiene foto. " : ""}
                {slide.illustration
                  ? `${slide.product ? "Se muestra" : "Sin foto: se muestra"} «${SLIDE_ILLUSTRATION_LABEL[slide.illustration]}».`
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
