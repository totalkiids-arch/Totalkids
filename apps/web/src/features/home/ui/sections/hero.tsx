import type { Route } from "next";
import Image from "next/image";
import type { ComponentType } from "react";

import { type StoreWork, WorkSlide } from "@/features/works";
import { ButtonLink } from "@/shared/ui/button";
import { Carousel, type CarouselSlide } from "@/shared/ui/carousel";
import { ArrowRightIcon } from "@/shared/ui/icons";

import {
  formatSlidePrice,
  productPath,
  productPriceLabel,
  SLIDE_ILLUSTRATION_LABEL,
  SLIDE_TINT_CLASS,
  type HomeSlide,
  type SlideIllustration,
} from "../../domain/home-slide";
import { BearScene, ElephantScene, GiraffeScene, LionScene, MonkeyScene } from "../animal-scenes";

export interface HeroSlideData {
  id: string;
  animal: string;
  background: string;
  eyebrow: string;
  title: string;
  highlight: string;
  /** Color del texto destacado (todos cumplen AA sobre blanco). */
  highlightClass: string;
  /** Precio anterior tachado junto al destacado (diapositivas de producto en oferta). */
  strike?: string;
  body: string;
  primary: { href: Route; label: string };
  secondary?: { href: Route; label: string };
  bubble: string | null;
  /** Animalito ilustrado; sin foto ni animalito, la diapositiva es solo texto. */
  Scene?: ComponentType<{ className?: string; label: string }>;
  sceneLabel: string;
  /** Foto subida desde el panel: reemplaza al animalito. */
  photo?: { src: string; alt: string; width: number | null; height: number | null };
}

const SCENES: Record<SlideIllustration, ComponentType<{ className?: string; label: string }>> = {
  jirafa: GiraffeScene,
  leon: LionScene,
  elefante: ElephantScene,
  oso: BearScene,
  mono: MonkeyScene,
};

const ANIMAL: Record<SlideIllustration, string> = {
  jirafa: "Jirafa",
  leon: "León",
  elefante: "Elefante",
  oso: "Oso",
  mono: "Mono",
};

/** Diapositiva editada en el panel (sección Portada) → diapositiva del carrusel. */
export function heroSlideFrom(slide: HomeSlide): HeroSlideData {
  const tint = SLIDE_TINT_CLASS[slide.tint];
  const p = slide.product;
  // Foto propia, o la del producto; sin ninguna, el animalito.
  const photo = slide.image ?? p?.image ?? null;
  const primary = p
    ? { href: productPath(p.slug) as Route, label: slide.primaryLabel ?? "Ver producto" }
    : {
        href: (slide.primaryHref ?? "/catalogo") as Route,
        label: slide.primaryLabel ?? "Ver catálogo",
      };
  return {
    id: slide.id,
    animal: slide.illustration ? ANIMAL[slide.illustration] : "Total Kids",
    background: tint.background,
    eyebrow: slide.eyebrow,
    title: slide.title ?? p?.name ?? "",
    // En una de producto, la tarjeta inclinada lleva el precio.
    highlight: p ? productPriceLabel(p) : (slide.highlight ?? ""),
    ...(p?.compareAtPrice != null ? { strike: formatSlidePrice(p.compareAtPrice) } : {}),
    highlightClass: tint.highlight,
    body: slide.body ?? p?.summary ?? "",
    primary,
    ...(slide.secondaryLabel && slide.secondaryHref
      ? { secondary: { href: slide.secondaryHref as Route, label: slide.secondaryLabel } }
      : {}),
    bubble: slide.bubble,
    ...(photo ? { photo } : slide.illustration ? { Scene: SCENES[slide.illustration] } : {}),
    sceneLabel: slide.illustration ? SLIDE_ILLUSTRATION_LABEL[slide.illustration] : "",
  };
}

/**
 * Diapositivas por defecto del banner principal, ilustradas con los animalitos
 * de la marca. Se editan en el panel (sección Portada); estas se usan solo si
 * la API no responde o si no hay ninguna diapositiva activa.
 */
const SLIDES: readonly HeroSlideData[] = [
  {
    id: "jirafa",
    animal: "Jirafa",
    background: "bg-soft-yellow",
    eyebrow: "Mobiliario infantil · Hogar y educación",
    title: "Muebles que invitan a",
    highlight: "aprender jugando",
    highlightClass: "text-brand-red",
    body: "Mesas, camas casita, libreros frontales y organizadores a la altura de los niños, pensados para que exploren, ordenen y crezcan con autonomía.",
    primary: { href: "/catalogo", label: "Ver catálogo" },
    secondary: { href: "/servicios/solicitar", label: "Cotizar para jardines" },
    bubble: "¡Le doy color a tu librero!",
    Scene: GiraffeScene,
    sceneLabel: "La jirafa del logo pinta un librero frontal con una brocha",
  },
  {
    id: "leon",
    animal: "León",
    background: "bg-soft-red",
    eyebrow: "Camas y cunas",
    title: "Camas casita para",
    highlight: "soñar en grande",
    highlightClass: "text-brand-purple",
    body: "Estructuras de madera a ras de suelo para que suban y bajen solos, con un techo que convierte la hora de dormir en juego.",
    primary: { href: "/catalogo/cunas" as Route, label: "Ver cunas y camas" },
    bubble: "¡Tac, tac! Techo listo.",
    Scene: LionScene,
    sceneLabel: "El león del logo clava el techo de una cama casita con un martillo",
  },
  {
    id: "elefante",
    animal: "Elefante",
    background: "bg-soft-green",
    eyebrow: "Mesas y sillas",
    title: "Mesas y sillas",
    highlight: "a su medida",
    highlightClass: "text-brand-green",
    body: "Alturas pensadas para cada edad: pies en el suelo y espalda apoyada para dibujar, comer y armar.",
    primary: { href: "/catalogo/mesas" as Route, label: "Ver mesas" },
    bubble: "¡Pinto con la trompa!",
    Scene: ElephantScene,
    sceneLabel: "El elefante del logo pinta una mesa con una brocha en la trompa",
  },
  {
    id: "oso",
    animal: "Oso",
    background: "bg-soft-purple",
    eyebrow: "Almacenamiento",
    title: "Cada juguete",
    highlight: "en su lugar",
    highlightClass: "text-brand-purple",
    body: "Cubos y baúles a su alcance para que ordenar sea parte del juego.",
    primary: { href: "/catalogo/almacenamiento" as Route, label: "Ver almacenamiento" },
    bubble: "Este cubo va aquí.",
    Scene: BearScene,
    sceneLabel: "El oso del logo guarda cubos de colores en un organizador",
  },
  {
    id: "mono",
    animal: "Mono",
    background: "bg-soft-blue",
    eyebrow: "Jardines y colegios",
    title: "Equipamos salas",
    highlight: "de punta a punta",
    highlightClass: "text-brand-blue",
    body: "Mesas, sillas y libreros resistentes para jardines infantiles, salas cuna y colegios, con cotización a medida.",
    primary: { href: "/servicios/solicitar", label: "Cotizar para mi institución" },
    secondary: { href: "/catalogo/junji" as Route, label: "Ver línea JUNJI" },
    bubble: "Lijo bien los bordes.",
    Scene: MonkeyScene,
    sceneLabel: "El mono del logo lija el respaldo de una silla",
  },
];

function HeroSlide({ slide }: { slide: HeroSlideData }) {
  const { Scene, photo } = slide;
  const hasVisual = Boolean(photo ?? Scene);
  return (
    <div className="flex h-full flex-wrap content-start items-center gap-6 px-6 pt-7 pb-24 sm:content-center sm:gap-8 sm:px-12 sm:pt-12 sm:pb-28">
      <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-5">
        <p className="flex items-center gap-2 self-start rounded-full bg-surface px-4 py-2 text-[13px] font-extrabold tracking-[1.5px] text-text-primary uppercase">
          <span aria-hidden className="size-2.5 rounded-[3px] bg-brand-green" />
          {slide.eyebrow}
        </p>
        <h2 className="text-[clamp(2.5rem,12.5vw,3.25rem)] leading-[1.02] font-extrabold sm:text-[clamp(3.25rem,5.5vw,4rem)]">
          {slide.title}{" "}
          <span
            className={`inline-block -rotate-2 rounded-xl bg-surface px-2 shadow-[0_5px_0_var(--color-ochre)] sm:rounded-2xl sm:px-3 lg:whitespace-nowrap ${slide.highlightClass}`}
          >
            {slide.highlight}
            {slide.strike ? (
              <s className="ml-2 align-middle text-[0.45em] font-bold text-text-secondary">
                <span className="sr-only">Antes: </span>
                {slide.strike}
              </s>
            ) : null}
          </span>
        </h2>
        {slide.body ? (
          <p className="max-w-[520px] text-[17px] text-text-body sm:text-[19px]">{slide.body}</p>
        ) : null}
        <div className="flex flex-wrap gap-3 pt-2">
          <ButtonLink href={slide.primary.href} size="lg">
            {slide.primary.label}
            <ArrowRightIcon size={20} />
          </ButtonLink>
          {slide.secondary ? (
            <ButtonLink href={slide.secondary.href} variant="light" size="lg">
              {slide.secondary.label}
            </ButtonLink>
          ) : null}
        </div>
      </div>

      {hasVisual ? (
        <div className="relative flex min-w-0 flex-[1_1_440px] justify-center">
          {slide.bubble ? (
            <p className="absolute top-0 right-0 z-10 max-w-44 rounded-[20px_20px_4px_20px] bg-surface px-4 py-2.5 font-heading text-sm leading-tight font-extrabold shadow-[0_4px_0_var(--color-ochre)] sm:text-lg">
              <span className="sr-only">{slide.animal} dice: </span>
              {slide.bubble}
            </p>
          ) : null}
          {photo ? (
            <Image
              src={photo.src}
              alt={photo.alt}
              width={photo.width ?? 1200}
              height={photo.height ?? 900}
              sizes="(min-width: 1024px) 560px, 90vw"
              unoptimized={!photo.src.startsWith("/")}
              className="h-auto max-h-[420px] w-full max-w-[560px] rounded-[28px] object-cover shadow-[0_6px_0_var(--color-ochre)]"
            />
          ) : Scene ? (
            <Scene label={slide.sceneLabel} className="h-auto w-full max-w-[560px]" />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Banner principal: carrusel con los animales del logo armando muebles.
 * Con una plantilla de campaña activa, su diapositiva abre el carrusel. Los
 * trabajos realizados publicados desde el panel (hasta 3) lo cierran, una
 * diapositiva cada uno; sin trabajos, quedan solo las fijas (y la campaña). */
export function Hero({
  campaignSlide,
  works = [],
  slides: edited = [],
}: {
  campaignSlide?: HeroSlideData;
  works?: readonly StoreWork[];
  /** Diapositivas activas del panel (sección Portada); vacío = las por defecto. */
  slides?: readonly HomeSlide[];
}) {
  const base = edited.length > 0 ? edited.map(heroSlideFrom) : SLIDES;
  const all = campaignSlide ? [campaignSlide, ...base] : base;
  const slides: CarouselSlide[] = [
    ...all.map((slide) => ({
      id: slide.id,
      label: `${slide.eyebrow}: ${slide.title} ${slide.highlight}`,
      className: slide.background,
      content: <HeroSlide slide={slide} />,
    })),
    ...works.map((work) => ({
      id: `trabajo-${work.id}`,
      label: `Nuestros trabajos: ${work.title}${work.commune ? `, ${work.commune}` : ""}`,
      className: "bg-cream",
      content: <WorkSlide work={work} />,
    })),
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 pt-6 pb-6 sm:px-6 sm:pt-10">
      <h1 className="sr-only">Total Kids: muebles infantiles que invitan a aprender jugando</h1>
      <Carousel
        label="Destacados de Total Kids"
        slides={slides}
        className="rounded-[28px] sm:rounded-[40px]"
      />
    </div>
  );
}
