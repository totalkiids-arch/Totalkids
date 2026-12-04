"use client";

import { useEffect, useState } from "react";

import { ChevronLeftIcon, ChevronRightIcon } from "@/shared/ui/icons";
import { Modal } from "@/shared/ui/modal";

import type { StoreWork } from "../domain/work";
import { WorkMedia } from "./work-media";

/** "la foto", "las 3 fotos", "el video", "las 4 fotos y el video"… */
function mediaCount(media: StoreWork["photos"]): string {
  const videos = media.filter((m) => m.kind === "video").length;
  const photos = media.length - videos;
  const part = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`);
  if (!videos) return photos === 1 ? "la foto" : `las ${photos} fotos`;
  if (!photos) return videos === 1 ? "el video" : `los ${videos} videos`;
  return `${part(photos, "la foto", "fotos")} y ${part(videos, "el video", "videos")}`;
}

/** Ancho de cada tarjeta: 1 columna en móvil, 2 desde 640 px y 3 desde 1024 px (máx. 1280). */
const CARD_SIZES = "(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw";
/** Foto de la galería: el diálogo ancho mide hasta 1024 px. */
const GALLERY_SIZES = "(min-width: 1024px) 976px, 100vw";

/**
 * Tarjetas de los trabajos y su galería. Las tarjetas cargan solo la primera
 * foto, en diferido (la sección está bajo el pliegue, no es LCP). La galería
 * se monta al abrirse: sus fotos se piden recién entonces, una a la vez.
 */
export function WorksGallery({ works }: { works: readonly StoreWork[] }) {
  // El Modal queda montado y solo cambia `open`: así, al cerrar, el <dialog>
  // devuelve el foco a la tarjeta. Su contenido (y las fotos) solo existe abierto.
  const [selected, setSelected] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const work = works[selected] ?? null;
  const setOpen = (index: number) => {
    setSelected(index);
    setIsOpen(true);
  };

  return (
    <>
      <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {works.map((item, index) => {
          const cover = item.photos[0];
          if (!cover) return null;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setOpen(index)}
                aria-haspopup="dialog"
                className="group flex h-full w-full flex-col overflow-hidden rounded-[24px] bg-surface text-left shadow-[0_2px_0_var(--color-border)] transition-transform focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-brand-blue motion-safe:hover:-translate-y-1"
              >
                <span className="relative block aspect-[4/3] w-full overflow-hidden bg-cream">
                  <WorkMedia
                    media={cover}
                    sizes={CARD_SIZES}
                    loading="lazy"
                    preview
                    className="motion-safe:transition-transform motion-safe:group-hover:scale-105"
                  />
                </span>
                <span className="flex flex-1 flex-col gap-1 px-5 py-4">
                  <span className="text-lg leading-snug font-extrabold">{item.title}</span>
                  {item.commune ? (
                    <span className="text-[15px] text-text-secondary">{item.commune}</span>
                  ) : null}
                  <span className="mt-auto pt-2 text-sm font-extrabold text-brand-blue">
                    Ver {mediaCount(item.photos)}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {work ? (
        <Modal
          open={isOpen}
          variant="wide"
          onClose={() => setIsOpen(false)}
          title={work.title}
          description={[work.commune, work.description].filter(Boolean).join(" · ") || undefined}
        >
          {/* key: al cambiar de trabajo, la galería vuelve a la primera foto. */}
          <Gallery key={work.id} work={work} />
        </Modal>
      ) : null}
    </>
  );
}

function Gallery({ work }: { work: StoreWork }) {
  const [index, setIndex] = useState(0);
  const total = work.photos.length;
  const photo = work.photos[index];
  const go = (step: number) => setIndex((current) => (current + step + total) % total);

  // Flechas del teclado mientras la galería está abierta (Esc lo maneja el <dialog>).
  useEffect(() => {
    if (total < 2) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setIndex((current) => (current - 1 + total) % total);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setIndex((current) => (current + 1) % total);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [total]);

  if (!photo) return null;
  return (
    <div className="flex flex-col gap-4" aria-roledescription="galería">
      <figure className="flex flex-col gap-3">
        <div className="relative h-[52dvh] w-full overflow-hidden rounded-xl bg-cream sm:h-[60dvh]">
          <WorkMedia key={photo.src} media={photo} sizes={GALLERY_SIZES} fit="contain" />
        </div>
        <figcaption className="text-[15px] text-text-body">{photo.alt}</figcaption>
      </figure>
      {total > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Anterior"
            className="flex size-12 items-center justify-center rounded-full border-2 border-brand-navy bg-surface hover:bg-soft-yellow"
          >
            <ChevronLeftIcon size={22} />
          </button>
          <p aria-live="polite" className="text-sm font-extrabold">
            {photo.kind === "video" ? "Video" : "Foto"} {index + 1} de {total}
          </p>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Siguiente"
            className="flex size-12 items-center justify-center rounded-full border-2 border-brand-navy bg-surface hover:bg-soft-yellow"
          >
            <ChevronRightIcon size={22} />
          </button>
        </div>
      ) : null}
      {total > 1 ? (
        <p className="text-center text-[13px] text-text-secondary">
          También puedes usar las flechas ← → del teclado.
        </p>
      ) : null}
    </div>
  );
}
