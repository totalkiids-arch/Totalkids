import Link from "next/link";
import type { Route } from "next";
import type { ReactNode } from "react";

import { listHomeWorks, WorkCard } from "@/features/works";
import { site } from "@/shared/config/site";
import { ButtonLink } from "@/shared/ui/button";
import { ArrowRightIcon, ChildIcon, HeartIcon, LeafIcon, SchoolIcon } from "@/shared/ui/icons";

import { ABOUT_HISTORY, ABOUT_TESTIMONIALS, visibleTestimonials } from "../domain/about";
import { BearScene, MonkeyScene } from "./animal-scenes";
import { ClientLogos } from "./sections/clients";
import { PublicProcurementBadges } from "./sections/state-supplier";

/**
 * Lo que hace Total Kids, con los mismos textos que ya usa el sitio (filosofía,
 * portada, franja de confianza e instituciones): aquí no se redactan promesas nuevas.
 */
const PILLARS: {
  icon: ReactNode;
  tint: string;
  title: string;
  text: string;
  link?: { href: Route; label: string };
}[] = [
  {
    icon: <ChildIcon size={28} className="text-yellow-ink" />,
    tint: "bg-cream",
    title: "Aprender jugando: Montessori y Pikler",
    text: "Un espacio a su medida les da libertad para elegir, ordenar y crear. Así cada mueble se convierte en una herramienta de aprendizaje.",
    link: { href: "/catalogo?categoria=montessori-pikler", label: "Ver Montessori y Pikler" },
  },
  {
    icon: <HeartIcon size={28} className="text-brand-red" />,
    tint: "bg-soft-red",
    title: "Para hogares, jardines y colegios",
    text: "Mesas, camas casita, libreros frontales y organizadores a la altura de los niños, pensados para que exploren, ordenen y crezcan con autonomía.",
  },
  {
    icon: <SchoolIcon size={28} className="text-brand-blue" />,
    tint: "bg-soft-blue",
    title: "Línea JUNJI",
    text: "Mesas, sillas y libreros resistentes para jardines infantiles, salas cuna y colegios, con cotización a medida.",
    link: { href: "/catalogo?categoria=junji", label: "Ver línea JUNJI" },
  },
  {
    icon: <LeafIcon size={28} className="text-brand-green" />,
    tint: "bg-soft-green",
    title: "Terminaciones seguras",
    text: site.safetyCertification,
  },
  {
    icon: <SchoolIcon size={28} className="text-brand-purple" />,
    tint: "bg-soft-purple",
    title: "Ventas a instituciones",
    text: "Armamos tu proyecto completo: mesas grupales, sillas apilables, casilleros y rincones de lectura. Cotización formal con factura.",
  },
];

const CARD = "rounded-[28px] bg-surface shadow-[0_2px_0_var(--color-border)] sm:rounded-[40px]";
const H2 = "text-[clamp(1.875rem,4vw,2.5rem)] leading-[1.08] font-extrabold";
const H3 = "text-[clamp(1.5rem,3vw,1.75rem)] leading-tight font-extrabold";
const EYEBROW = "text-sm font-extrabold tracking-[2px] uppercase";

/**
 * Tienda · Quiénes somos (/nosotros): historia del taller, qué hace, quiénes
 * confían en él y llamados a la acción. Los textos que entrega el cliente viven
 * en ../domain/about.ts. Trabajos realizados y testimonios solo aparecen si hay.
 */
export async function AboutScreen() {
  // Mismos trabajos y caché que el carrusel del inicio (hasta 3); vacío si la API no responde.
  const works = await listHomeWorks();
  const testimonials = visibleTestimonials(ABOUT_TESTIMONIALS);

  return (
    <>
      <section aria-labelledby="nosotros-titulo" className="bg-soft-yellow">
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-3 px-4 py-12 sm:px-6">
          <p className={`${EYEBROW} text-brand-red-deep`}>{site.tagline}</p>
          <h1
            id="nosotros-titulo"
            className="text-[clamp(2.25rem,5vw,3.5rem)] leading-none font-extrabold"
          >
            Quiénes somos
          </h1>
          <p className="max-w-2xl text-lg text-text-body">
            Somos {site.name}, un taller de muebles infantiles de madera en Temuco.{" "}
            {site.description}
          </p>
        </div>
      </section>

      <section aria-labelledby="historia" className="mx-auto max-w-7xl px-4 pt-12 pb-6 sm:px-6">
        <div className={`${CARD} flex flex-wrap items-center gap-8 px-6 py-8 sm:px-12 sm:py-10`}>
          <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-4">
            <p className={`${EYEBROW} text-brand-green`}>Desde {ABOUT_HISTORY.foundedYear}</p>
            <h2 id="historia" className={H2}>
              Nuestra historia
            </h2>
            <p className="text-[17px] font-extrabold">Fundado por {ABOUT_HISTORY.founders}.</p>
            {ABOUT_HISTORY.paragraphs.map((paragraph) => (
              <p key={paragraph} className="text-[17px] text-text-body">
                {paragraph}
              </p>
            ))}
          </div>
          <BearScene
            label="El oso del logo guarda cubos de colores en un organizador"
            className="h-auto w-full max-w-[420px] flex-[1_1_300px]"
          />
        </div>
      </section>

      <section aria-labelledby="quienes-somos" className="mx-auto max-w-7xl px-4 pt-6 pb-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-8 pb-8">
          <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-3">
            <p className={`${EYEBROW} text-brand-purple`}>Taller en Temuco</p>
            <h2 id="quienes-somos" className={H2}>
              Muebles de madera para aprender jugando
            </h2>
            <p className="text-[17px] text-text-body">
              Fabricamos en nuestro taller de Temuco, Región de La Araucanía, muebles infantiles de
              madera: cunas, camas, mesas, sillas, mudadores y línea Montessori y Pikler para
              hogares, jardines infantiles, salas cuna y colegios.
            </p>
          </div>
          <MonkeyScene
            label="El mono del logo lija el respaldo de una silla"
            className="h-auto w-full max-w-[360px] flex-[1_1_260px]"
          />
        </div>
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-5">
          {PILLARS.map((pillar) => (
            <li key={pillar.title} className="flex flex-col gap-2.5 rounded-3xl bg-surface p-6">
              <span
                className={`flex size-14 items-center justify-center rounded-[18px] ${pillar.tint}`}
              >
                {pillar.icon}
              </span>
              <h3 className="text-[22px] leading-tight font-extrabold">{pillar.title}</h3>
              <p className="text-[15px] text-text-secondary">{pillar.text}</p>
              {pillar.link ? (
                <Link
                  href={pillar.link.href}
                  className="mt-auto inline-flex min-h-11 items-center gap-1.5 self-start rounded font-extrabold text-brand-blue hover:underline"
                >
                  {pillar.link.label}
                  <ArrowRightIcon size={18} />
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="confian" className="mx-auto max-w-7xl px-4 pt-6 pb-6 sm:px-6">
        <div className={`${CARD} flex flex-col gap-8 px-6 py-8 sm:px-12 sm:py-10`}>
          <div className="flex flex-col items-center gap-2 text-center">
            <h2 id="confian" className={H2}>
              Confían en nosotros
            </h2>
            <p className="max-w-2xl text-[17px] text-text-body">
              Municipalidades e instituciones que ya equiparon sus espacios con {site.name}. Somos
              proveedores del Estado vía ChileCompra.
            </p>
          </div>
          <ClientLogos />
          <ul
            aria-label="Proveedores del Estado y compras públicas"
            className="flex flex-wrap items-center justify-center gap-x-10 gap-y-6"
          >
            <PublicProcurementBadges />
          </ul>

          {works.length > 0 ? (
            <div className="flex flex-col gap-5">
              <h3 className={H3}>Trabajos realizados</h3>
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))] gap-5">
                {works.map((work) => (
                  <li key={work.id} className="flex">
                    <WorkCard work={work} headingLevel="h4" />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {testimonials.length > 0 ? (
            <div className="flex flex-col gap-5">
              <h3 className={H3}>Testimonios</h3>
              <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-5">
                {testimonials.map((item) => (
                  <li key={`${item.name}-${item.quote}`}>
                    <figure className="flex h-full flex-col gap-3 rounded-3xl bg-cream p-6">
                      <blockquote className="text-[17px] text-text-body">
                        <p>«{item.quote}»</p>
                      </blockquote>
                      <figcaption className="mt-auto">
                        <strong className="block font-extrabold">{item.name}</strong>
                        {item.role ? (
                          <span className="text-sm text-text-secondary">{item.role}</span>
                        ) : null}
                      </figcaption>
                    </figure>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </section>

      <section
        aria-labelledby="nosotros-cierre"
        className="mx-auto max-w-7xl px-4 pt-6 pb-16 sm:px-6"
      >
        <div className="on-dark flex flex-col items-start gap-4 rounded-[28px] bg-brand-blue px-6 py-10 text-white sm:rounded-[40px] sm:px-12 sm:py-12">
          <h2 id="nosotros-cierre" className={`${H2} text-white`}>
            Muebles que invitan a aprender jugando
          </h2>
          <p className="max-w-2xl text-lg text-on-blue">
            Revisa el catálogo o pide una cotización formal con factura para tu jardín, sala cuna o
            colegio.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <ButtonLink
              href="/catalogo"
              variant="accent"
              size="lg"
              className="text-center whitespace-normal"
            >
              Ver catálogo
            </ButtonLink>
            <ButtonLink
              href="/servicios/solicitar"
              variant="light"
              size="lg"
              className="text-center whitespace-normal"
            >
              Cotizar para mi institución
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
