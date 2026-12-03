"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { buttonClasses } from "@/shared/ui/button";
import { ImageIcon } from "@/shared/ui/icons";

import type { StoreWork } from "../domain/work";
import { WorkPhotosDialog } from "./work-photos-dialog";
import { optimizable } from "./work-thumb";

/** Una tarjeta por columna: 3 en escritorio (~400 px), 2 en tableta, 1 en teléfono. */
const PHOTO_SIZES = "(min-width: 1024px) 400px, (min-width: 640px) 50vw, calc(100vw - 32px)";

/**
 * Tarjeta de un trabajo realizado: primera foto (optimizada y diferida, nunca
 * es el LCP), título, comuna y «Ver fotos», que abre la galería del trabajo.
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
  const cover = work.photos[0];
  const total = work.photos.length;

  return (
    <article className="flex w-full flex-col overflow-hidden rounded-3xl bg-surface shadow-[0_2px_0_var(--color-border)]">
      <div className="relative aspect-[4/3] w-full bg-cream">
        {cover ? (
          <Image
            src={cover.src}
            alt={cover.alt}
            fill
            sizes={PHOTO_SIZES}
            loading="lazy"
            unoptimized={!optimizable(cover.src)}
            className="object-cover"
          />
        ) : null}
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
          Ver fotos
          <span className="sr-only">
            {" "}
            de {work.title} ({total === 1 ? "1 foto" : `${String(total)} fotos`})
          </span>
        </button>
      </div>
      <WorkPhotosDialog work={work} open={open} onClose={() => setOpen(false)} />
    </article>
  );
}
