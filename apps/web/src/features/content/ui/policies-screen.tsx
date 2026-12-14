import type { ComponentType } from "react";

import { site } from "@/shared/config/site";
import { ButtonLink } from "@/shared/ui/button";
import {
  ArrowLeftIcon,
  BookIcon,
  BoxIcon,
  CardIcon,
  CheckIcon,
  ClockIcon,
  MailIcon,
  PhoneIcon,
  TagIcon,
  ToolIcon,
  TruckIcon,
  UserIcon,
} from "@/shared/ui/icons";

import {
  POLICIES_UPDATED,
  POLICY_HIGHLIGHTS,
  POLICY_SECTIONS,
  type PolicyBlock,
  type PolicyIcon,
} from "../domain/policies";

const ICONS: Record<PolicyIcon, ComponentType<{ size?: number; className?: string }>> = {
  doc: BookIcon,
  card: CardIcon,
  truck: TruckIcon,
  return: ArrowLeftIcon,
  tool: ToolIcon,
  tag: TagIcon,
  box: BoxIcon,
  user: UserIcon,
};

/** "2026-12-03" → "3 de diciembre de 2026" (mediodía: sin saltos por zona horaria). */
const updatedLabel = new Date(`${POLICIES_UPDATED}T12:00:00`).toLocaleDateString("es-CL", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** Enlaces a cada sección, con su ícono. Área táctil de 44 px (RNF-09). */
function SectionLinks({ className = "" }: { className?: string }) {
  return (
    <ul className={`flex flex-col ${className}`}>
      {POLICY_SECTIONS.map((section) => {
        const Icon = ICONS[section.icon];
        return (
          <li key={section.id}>
            <a
              href={`#${section.id}`}
              className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 font-bold hover:bg-soft-blue"
            >
              <Icon size={18} className="shrink-0 text-brand-blue" />
              {section.title}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

function Block({ block }: { block: PolicyBlock }) {
  if (typeof block === "string") return <p className="text-text-body">{block}</p>;
  return (
    <ul className="flex flex-col gap-2.5">
      {block.list.map((item) => (
        <li key={item} className="flex gap-3 text-text-body">
          <span
            aria-hidden
            className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-soft-green text-brand-green"
          >
            <CheckIcon size={13} strokeWidth={3} />
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

/** Tienda y compra · Políticas: condiciones de compra, despacho, garantía y privacidad. */
export function PoliciesScreen() {
  return (
    <>
      <section aria-labelledby="politicas-titulo" className="bg-soft-blue">
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-3 px-4 pt-12 pb-24 sm:px-6">
          <p className="rounded-full bg-surface px-3 py-1 text-sm font-extrabold text-brand-blue">
            Políticas de la tienda
          </p>
          <h1
            id="politicas-titulo"
            className="text-[clamp(2.25rem,5vw,3.5rem)] leading-none font-extrabold"
          >
            Compra tranquilo
          </h1>
          <p className="max-w-2xl text-lg text-text-body">
            Cómo compras, recibes, cambias y cuidamos tus datos en {site.name}. Sin letra chica.
          </p>
          <p className="text-sm text-text-secondary">
            Última actualización: <time dateTime={POLICIES_UPDATED}>{updatedLabel}</time>
          </p>
        </div>
      </section>

      {/* Lo esencial, montado sobre el borde del encabezado. */}
      <div className="mx-auto -mt-14 max-w-7xl px-4 sm:px-6">
        <h2 className="sr-only">Lo más importante</h2>
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {POLICY_HIGHLIGHTS.map((item) => {
            const Icon = ICONS[item.icon];
            return (
              <li key={item.title}>
                <a
                  href={item.href}
                  className="flex h-full flex-col gap-2 rounded-[24px] bg-surface p-4 shadow-[0_2px_0_var(--color-border)] transition-transform focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-brand-blue motion-safe:hover:-translate-y-1 sm:p-5"
                >
                  <span
                    aria-hidden
                    className="flex size-10 items-center justify-center rounded-2xl bg-soft-yellow text-brand-navy"
                  >
                    <Icon size={20} />
                  </span>
                  <span className="leading-tight font-extrabold">{item.title}</span>
                  <span className="text-sm text-text-secondary">{item.text}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[260px_1fr]">
        {/* Teléfono: índice plegable, para no empujar el contenido. Escritorio: fijo al costado. */}
        <details className="group rounded-2xl border-2 border-chip-border bg-surface lg:hidden">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 font-extrabold [&::-webkit-details-marker]:hidden">
            En esta página
            <span aria-hidden className="text-xl transition-transform group-open:rotate-45">
              +
            </span>
          </summary>
          <SectionLinks className="px-2 pb-2" />
        </details>
        <nav
          aria-label="En esta página"
          className="hidden lg:sticky lg:top-6 lg:block lg:self-start"
        >
          <p className="mb-2 px-3 font-extrabold text-text-secondary">En esta página</p>
          <SectionLinks />
        </nav>

        <div className="flex min-w-0 flex-col gap-6">
          {POLICY_SECTIONS.map((section) => {
            const Icon = ICONS[section.icon];
            return (
              <section
                key={section.id}
                id={section.id}
                aria-labelledby={`${section.id}-titulo`}
                className="flex scroll-mt-6 flex-col gap-4 rounded-[28px] bg-surface p-6 shadow-[0_2px_0_var(--color-border)] sm:p-8"
              >
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden
                    className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-soft-blue text-brand-blue"
                  >
                    <Icon size={24} />
                  </span>
                  <h2
                    id={`${section.id}-titulo`}
                    className="text-[clamp(1.375rem,3vw,1.625rem)] leading-tight font-extrabold"
                  >
                    {section.title}
                  </h2>
                </div>
                <p className="rounded-2xl border-l-4 border-brand-yellow bg-soft-yellow px-4 py-3 font-bold text-text-primary">
                  {section.summary}
                </p>
                <div className="flex max-w-[65ch] flex-col gap-3">
                  {section.body.map((block, index) => (
                    <Block key={index} block={block} />
                  ))}
                </div>
              </section>
            );
          })}

          <section
            aria-labelledby="politicas-ayuda"
            className="flex flex-col gap-5 rounded-[28px] bg-brand-navy p-6 text-white sm:p-8"
          >
            <div className="flex flex-col gap-1">
              <h2 id="politicas-ayuda" className="text-[26px] leading-tight font-extrabold">
                ¿Tienes dudas?
              </h2>
              <p className="text-on-dark-muted">
                Escríbenos y te respondemos dentro del horario de atención.
              </p>
            </div>
            <ul className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-x-6">
              <li className="flex items-center gap-2">
                <MailIcon size={18} className="text-brand-yellow" />
                {site.salesEmail}
              </li>
              <li className="flex items-center gap-2">
                <PhoneIcon size={18} className="text-brand-yellow" />
                {site.phone}
              </li>
              <li className="flex items-center gap-2">
                <ClockIcon size={18} className="text-brand-yellow" />
                {site.hours}
              </li>
            </ul>
            <div className="flex flex-wrap gap-3">
              <ButtonLink
                href={{ pathname: "/servicios/solicitar", query: { servicio: "garantia" } }}
                variant="light"
              >
                <ToolIcon />
                Solicitar ayuda o garantía
              </ButtonLink>
              <ButtonLink href="/suscripcion" variant="light">
                <MailIcon />
                Gestionar suscripción
              </ButtonLink>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
