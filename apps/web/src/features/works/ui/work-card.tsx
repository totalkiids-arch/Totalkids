"use client";

import { useEffect, useRef, useState } from "react";

import { buttonClasses } from "@/shared/ui/button";
import { ImageIcon } from "@/shared/ui/icons";

import { workCover, workMediaLabels, type StoreWork } from "../domain/work";
import { WorkMedia } from "./work-media";
import { WorkPhotosDialog } from "./work-photos-dialog";

/** Una tarjeta por columna: 3 en escritorio (~400 px), 2 en tableta, 1 en teléfono. */
const PHOTO_SIZES = "(min-width: 1024px) 400px, (min-width: 640px) 50vw, calc(100vw - 32px)";

/**
 * Tarjeta de un trabajo realizado: primera foto (optimizada y diferida, nunca
 * es el LCP; si solo tiene videos, el primero, que no se pide hasta que se
 * reproduce), título, comuna y «Ver fotos», que abre la galería del trabajo.
 * Al cerrar la galería el foco vuelve al botón (como en WorkSlide).
 */
export function WorkCard({
  work,
  headingLevel = "h3",
}: {
  work: StoreWork;
  /** Nivel del título según dónde vaya la tarjeta en la página. */
  headingLevel?: "h3" | "h4";
}) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) opener.current?.focus();
    wasOpen.current = open;
  }, [open]);

  const Heading = headingLevel;
  const cover = workCover(work.photos);
  const media = workMediaLabels(work.photos);

  return (
    <article className="flex w-full flex-col overflow-hidden rounded-3xl bg-surface shadow-[0_2px_0_var(--color-border)]">
      <div className="relative aspect-[4/3] w-full bg-cream">
        {cover ? <WorkMedia media={cover} sizes={PHOTO_SIZES} loading="lazy" preview /> : null}
      </div>
      <div className="flex flex-1 flex-col items-start gap-2 p-5">
        <Heading className="text-xl leading-tight font-extrabold break-words">{work.title}</Heading>
        {work.commune ? (
          <p className="text-[15px] font-bold text-text-secondary">{work.commune}</p>
        ) : null}
        <button
          ref={opener}
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          className={buttonClasses({ variant: "outline", className: "mt-auto" })}
        >
          <ImageIcon size={20} />
          {media.label}
          <span className="sr-only">
            {" "}
            de {work.title} ({media.count})
          </span>
        </button>
      </div>
      <WorkPhotosDialog work={work} open={open} onClose={() => setOpen(false)} />
    </article>
  );
}
