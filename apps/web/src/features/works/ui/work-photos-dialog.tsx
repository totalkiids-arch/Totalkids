"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

import { ChevronLeftIcon, ChevronRightIcon } from "@/shared/ui/icons";
import { Modal } from "@/shared/ui/modal";

import type { StoreWork } from "../domain/work";
import { optimizable } from "./work-thumb";

/** Foto de la galería: el diálogo ancho mide hasta 1024 px. */
const GALLERY_SIZES = "(min-width: 1024px) 976px, 100vw";

/**
 * Galería accesible de un trabajo (Modal sobre <dialog>): el foco queda dentro
 * y Esc la cierra. Su contenido, y por lo tanto las fotos, solo existe abierta:
 * se piden recién entonces, una a la vez.
 */
export function WorkPhotosDialog({
  work,
  open,
  onClose,
}: {
  work: StoreWork;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      variant="wide"
      onClose={onClose}
      title={work.title}
      description={[work.commune, work.description].filter(Boolean).join(" · ") || undefined}
    >
      {/* key: al cambiar de trabajo, la galería vuelve a la primera foto. */}
      <Gallery key={work.id} work={work} />
    </Modal>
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
          <Image
            key={photo.src}
            src={photo.src}
            alt={photo.alt}
            fill
            sizes={GALLERY_SIZES}
            unoptimized={!optimizable(photo.src)}
            className="object-contain"
          />
        </div>
        <figcaption className="text-[15px] text-text-body">{photo.alt}</figcaption>
      </figure>
      {total > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Foto anterior"
            className="flex size-12 items-center justify-center rounded-full border-2 border-brand-navy bg-surface hover:bg-soft-yellow"
          >
            <ChevronLeftIcon size={22} />
          </button>
          <p aria-live="polite" className="text-sm font-extrabold">
            Foto {index + 1} de {total}
          </p>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Foto siguiente"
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
