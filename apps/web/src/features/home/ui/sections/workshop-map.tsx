import { MAPS_EMBED_URL, MAPS_URL, site } from "@/shared/config/site";
import { buttonClasses } from "@/shared/ui/button";
import { ClockIcon, PhoneIcon, PinIcon } from "@/shared/ui/icons";

/**
 * Dónde está el taller: dirección, horario y el mapa de Google Maps. El mapa
 * carga recién al acercarse a la sección (loading="lazy"); sin él, el enlace
 * «Cómo llegar» sigue funcionando.
 */
export function WorkshopMap() {
  return (
    <section aria-labelledby="taller" className="mx-auto max-w-7xl px-4 pt-6 pb-6 sm:px-6">
      <div className="flex flex-wrap items-stretch gap-8 rounded-[28px] bg-surface px-6 py-8 shadow-[0_2px_0_var(--color-border)] sm:rounded-[40px] sm:px-12 sm:py-10">
        <div className="flex min-w-0 flex-[1_1_320px] flex-col justify-center gap-3.5">
          <p className="self-start rounded-full bg-soft-red px-3.5 py-1.5 text-[13px] font-extrabold tracking-[1.5px] text-brand-red-deep uppercase">
            Taller en {site.locality}
          </p>
          <h2
            id="taller"
            className="text-[clamp(1.875rem,4vw,2.5rem)] leading-[1.08] font-extrabold"
          >
            Visítanos en nuestro taller
          </h2>
          <ul className="flex flex-col gap-2.5 text-[17px] text-text-body">
            <li className="flex items-start gap-2.5">
              <PinIcon size={22} className="mt-0.5 shrink-0 text-brand-red" />
              <span>
                {site.address}, {site.region}.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <ClockIcon size={22} className="mt-0.5 shrink-0 text-brand-purple" />
              {site.hours}
            </li>
            <li className="flex items-start gap-2.5">
              <PhoneIcon size={22} className="mt-0.5 shrink-0 text-brand-green" />
              <a
                href={`tel:${site.phone.replace(/\s/g, "")}`}
                className="font-bold underline-offset-2 hover:underline"
              >
                {site.phone}
              </a>
            </li>
          </ul>
          <p className="text-[15px] text-text-secondary">
            Puedes retirar tus compras aquí sin costo.
          </p>
          <div className="pt-1">
            <a
              href={MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClasses({ variant: "danger" })}
            >
              Cómo llegar
              <span className="sr-only"> (abre Google Maps en una pestaña nueva)</span>
            </a>
          </div>
        </div>
        <div className="min-h-[300px] min-w-0 flex-[1_1_420px] overflow-hidden rounded-3xl border-4 border-cream bg-cream">
          <iframe
            src={MAPS_EMBED_URL}
            title={`Mapa: taller de ${site.name} en ${site.address}`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="block h-full min-h-[300px] w-full border-0"
          />
        </div>
      </div>
    </section>
  );
}
