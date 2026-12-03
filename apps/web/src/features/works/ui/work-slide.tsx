"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { buttonClasses } from "@/shared/ui/button";
import { useCarouselSlide } from "@/shared/ui/carousel";
import { ImageIcon } from "@/shared/ui/icons";

import type { StoreWork } from "../domain/work";
import { WorkPhotosDialog } from "./work-photos-dialog";
import { optimizable } from "./work-thumb";

/**
 * Ancho de la foto: hasta 560 px (el marco de las ilustraciones). En móvil, la
 * columna ocupa el ancho menos los márgenes del inicio (16 px) y del carrusel (24 px).
 */
const PHOTO_SIZES = "(min-width: 640px) 560px, calc(100vw - 80px)";
/** Títulos largos: un paso más chicos, para que la diapositiva no crezca más que las fijas. */
const LONG_TITLE = 40;
/** La comuna va como destacado del título solo si cabe en una línea. */
const SHORT_COMMUNE = 24;

/**
 * Diapositiva de un trabajo realizado para el carrusel principal del inicio:
 * misma estructura que las de los animales (texto a la izquierda, imagen a la
 * derecha, en el marco de 560 × 440) para que el carrusel no cambie de alto.
 *
 * RNF-06: la foto no tiene prioridad y se monta recién cuando la diapositiva es
 * la activa o la siguiente; la del LCP sigue siendo la primera del carrusel.
 * «Ver fotos» abre la galería del trabajo; al cerrarla el foco vuelve al botón.
 */
export function WorkSlide({ work }: { work: StoreWork }) {
  const { near } = useCarouselSlide();
  // Una vez cerca, la foto queda montada (no se vuelve a pedir al rotar).
  const [seen, setSeen] = useState(near);
  if (near && !seen) setSeen(true);

  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  // El <dialog> devuelve el foco a quien lo abrió, pero Safari no enfoca los
  // botones al hacer clic: se lo devolvemos explícitamente al cerrar.
  useEffect(() => {
    if (wasOpen.current && !open) opener.current?.focus();
    wasOpen.current = open;
  }, [open]);

  const cover = work.photos[0];
  const total = work.photos.length;
  const commune = work.commune;
  const communeAsHighlight = commune !== null && commune.length <= SHORT_COMMUNE;
  const titleSize =
    work.title.length > LONG_TITLE
      ? "text-[clamp(2rem,9vw,2.5rem)] sm:text-[clamp(2.5rem,4.2vw,3rem)]"
      : "text-[clamp(2.5rem,12.5vw,3.25rem)] sm:text-[clamp(3.25rem,5.5vw,4rem)]";

  return (
    <div className="flex h-full flex-wrap content-start items-center gap-6 px-6 pt-7 pb-24 sm:content-center sm:gap-8 sm:px-12 sm:pt-12 sm:pb-28">
      <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-5">
        <p className="flex items-center gap-2 self-start rounded-full bg-surface px-4 py-2 text-[13px] font-extrabold tracking-[1.5px] text-text-primary uppercase">
          <span aria-hidden className="size-2.5 rounded-[3px] bg-brand-green" />
          Nuestros trabajos
        </p>
        <h2 className={`${titleSize} leading-[1.02] font-extrabold break-words`}>
          {work.title}
          {communeAsHighlight ? (
            <>
              {" "}
              <span className="inline-block -rotate-2 rounded-xl bg-surface px-2 text-brand-blue shadow-[0_5px_0_var(--color-ochre)] sm:rounded-2xl sm:px-3 lg:whitespace-nowrap">
                en {commune}
              </span>
            </>
          ) : null}
        </h2>
        {commune && !communeAsHighlight ? (
          <p className="text-[17px] font-extrabold text-text-primary sm:text-[19px]">{commune}</p>
        ) : null}
        {work.description ? (
          <p className="line-clamp-3 max-w-[520px] text-[17px] text-text-body sm:text-[19px]">
            {work.description}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            ref={opener}
            type="button"
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
            className={buttonClasses({ size: "lg" })}
          >
            <ImageIcon size={20} />
            Ver fotos
            <span className="sr-only">
              {" "}
              de {work.title} ({total === 1 ? "1 foto" : `${String(total)} fotos`})
            </span>
          </button>
        </div>
      </div>

      <div className="relative flex min-w-0 flex-[1_1_440px] justify-center">
        <div className="relative aspect-[560/440] w-full max-w-[560px] overflow-hidden rounded-[28px] border-[6px] border-surface bg-cream shadow-[0_6px_0_var(--color-ochre)] sm:rounded-[36px]">
          {cover && seen ? (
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
      </div>

      <WorkPhotosDialog work={work} open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
