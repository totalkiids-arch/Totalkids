import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { footerCategoryNav, footerHelpNav, type NavItem } from "@/shared/config/routes";
import { site } from "@/shared/config/site";
import { CookieSettingsButton } from "@/shared/ui/analytics/google-tag-manager";
import { Logo } from "@/shared/ui/brand/logo";
import { FacebookLogo, InstagramLogo, WhatsAppLogo } from "@/shared/ui/brand/social-icons";
import { ClockIcon, MailIcon, PhoneIcon, PinIcon } from "@/shared/ui/icons";

function LinkColumn({ title, items }: { title: string; items: readonly NavItem[] }) {
  return (
    <nav aria-label={title}>
      <h2 className="mb-3.5 text-xl font-bold text-white">{title}</h2>
      <ul className="flex flex-col gap-2 text-[15px]">
        {items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} className="rounded hover:text-white hover:underline">
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function ContactLine({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      {icon}
      {children}
    </li>
  );
}

/** Redes de `site`. Las que aún no tienen dirección se muestran igual, sin enlace. */
const SOCIAL_LINKS = [
  { label: "Instagram", href: site.instagram, Logo: InstagramLogo },
  { label: "Facebook", href: site.facebook, Logo: FacebookLogo },
  {
    label: "WhatsApp",
    href: site.whatsapp ? `https://wa.me/${site.whatsapp}` : null,
    Logo: WhatsAppLogo,
  },
];

const SOCIAL_ICON =
  "grid size-11 place-items-center rounded-full bg-white/10 text-white motion-safe:transition-colors";

function SocialLinks() {
  return (
    <ul aria-label="Redes sociales" className="flex gap-3">
      {SOCIAL_LINKS.map(({ label, href, Logo: SocialLogo }) => (
        <li key={label}>
          {href ? (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${site.name} en ${label} (se abre en una pestaña nueva)`}
              title={label}
              className={`${SOCIAL_ICON} hover:bg-brand-yellow hover:text-brand-navy focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow`}
            >
              <SocialLogo className="size-5.5" />
            </a>
          ) : (
            <span
              role="img"
              aria-label={`${label}: próximamente`}
              title={`${label}: próximamente`}
              className={SOCIAL_ICON}
            >
              <SocialLogo className="size-5.5" />
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * Totalmuebles y Total Kids son empresas hermanas. La imagen tiene fondo
 * blanco, así que va en una tarjeta blanca para no cortar contra el pie oscuro.
 * Ancho: el de la columna, hasta 336px (en 360px llena la columna sin desbordar).
 */
function SisterCompanies() {
  return (
    <a
      href="https://totalmuebles.cl"
      target="_blank"
      rel="noopener noreferrer"
      className="block w-full max-w-84 rounded-2xl bg-white p-2 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow motion-safe:transition-transform motion-safe:hover:-translate-y-0.5"
    >
      <Image
        src="/brand/empresas-hermanas.webp"
        width={1200}
        height={522}
        alt="Totalmuebles y Total Kids, empresas hermanas"
        sizes="(max-width: 384px) calc(100vw - 48px), 320px"
        className="h-auto w-full"
      />
      <span className="sr-only">(se abre en una pestaña nueva)</span>
    </a>
  );
}

const DEVELOPER = { name: "Cosmo Software", url: "https://portafolioweb-inky.vercel.app/" };

/**
 * Crédito del proyecto al pie: una píldora con los colores de la tienda que
 * lleva al portafolio de Cosmo Software (pestaña nueva). La franja arcoíris
 * de arriba repite la de la cabecera para cerrar la página.
 */
function DeveloperCredit() {
  return (
    <div className="bg-black/20">
      <div aria-hidden className="flex h-1">
        {[
          "bg-brand-red",
          "bg-logo-orange",
          "bg-brand-yellow",
          "bg-logo-green",
          "bg-logo-sky",
          "bg-brand-purple",
        ].map((color) => (
          <span key={color} className={`flex-1 ${color}`} />
        ))}
      </div>
      <div className="mx-auto flex max-w-7xl justify-center px-4 py-4 sm:px-6">
        <a
          href={DEVELOPER.url}
          target="_blank"
          rel="noopener"
          className="group inline-flex items-center gap-3 rounded-full border-2 border-navy-line bg-brand-navy py-1.5 pr-4 pl-1.5 text-[13px] text-on-dark-muted hover:border-brand-yellow focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow motion-safe:transition-[transform,border-color] motion-safe:hover:-translate-y-0.5"
        >
          <span
            aria-hidden
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-yellow text-brand-navy motion-safe:transition-transform motion-safe:group-hover:rotate-45"
          >
            <svg viewBox="0 0 24 24" className="size-4.5" fill="currentColor">
              <path d="M12 2.5c.5 4.8 2.7 7 7.5 7.5-4.8.5-7 2.7-7.5 7.5-.5-4.8-2.7-7-7.5-7.5 4.8-.5 7-2.7 7.5-7.5Z" />
              <circle cx="19" cy="19" r="1.6" />
              <circle cx="5" cy="4.5" r="1.2" />
            </svg>
          </span>
          <span>
            Proyecto creado por{" "}
            <strong className="font-extrabold text-white group-hover:text-brand-yellow">
              {DEVELOPER.name}
            </strong>
          </span>
          <span
            aria-hidden
            className="text-brand-yellow motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
          >
            ↗
          </span>
          <span className="sr-only">(se abre en una pestaña nueva)</span>
        </a>
      </div>
    </div>
  );
}

export function StoreFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="on-dark bg-brand-navy text-on-dark">
      <div className="mx-auto grid max-w-7xl grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-8 px-4 pt-14 pb-10 sm:px-6">
        <div className="flex flex-col gap-3.5">
          <Logo size="footer" />
          <p className="text-[15px]">{site.description}</p>
          <SocialLinks />
          <SisterCompanies />
        </div>
        <LinkColumn title="Categorías" items={footerCategoryNav} />
        <LinkColumn title="Ayuda" items={footerHelpNav} />
        <div>
          <h2 className="mb-3.5 text-xl font-bold text-white">Contacto</h2>
          <ul className="flex flex-col gap-2.5 text-[15px]">
            <ContactLine icon={<PinIcon size={18} className="shrink-0 text-brand-yellow" />}>
              {site.address}
            </ContactLine>
            <ContactLine icon={<PhoneIcon size={18} className="shrink-0 text-brand-yellow" />}>
              {site.phone}
            </ContactLine>
            <ContactLine icon={<MailIcon size={18} className="shrink-0 text-brand-yellow" />}>
              {site.email}
            </ContactLine>
            <ContactLine icon={<ClockIcon size={18} className="shrink-0 text-brand-yellow" />}>
              {site.hours}
            </ContactLine>
          </ul>
        </div>
      </div>
      <div className="border-t border-navy-line">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2 px-4 py-4.5 text-[13px] text-on-dark-muted sm:px-6">
          <p>
            © {year} {site.name}. Todos los derechos reservados.
          </p>
          <p className="flex gap-3">
            <Link href="/politicas#terminos" className="rounded hover:underline">
              Términos y condiciones
            </Link>
            <Link href="/politicas#privacidad" className="rounded hover:underline">
              Política de privacidad
            </Link>
            <CookieSettingsButton className="cursor-pointer rounded hover:underline" />
          </p>
        </div>
      </div>
      <DeveloperCredit />
    </footer>
  );
}
