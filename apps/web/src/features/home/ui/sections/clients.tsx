import { LogoSlider } from "@/shared/ui/logo-slider";

import { DEFAULT_CLIENT_LOGOS, type ClientLogo } from "../../domain/client-logo";

/**
 * Carrusel de logos de los clientes, sin título (lo usan el inicio y /nosotros).
 * `clients` viene del panel (Portada); null = la API no respondió y se muestran
 * los de siempre. Sin logos visibles no se muestra nada.
 */
export function ClientLogos({ clients }: { clients: readonly ClientLogo[] | null }) {
  const logos = (clients ?? DEFAULT_CLIENT_LOGOS).map((c) => ({
    src: c.image.src,
    alt: c.name,
    width: c.image.width,
    height: c.image.height,
  }));
  if (logos.length === 0) return null;
  return <LogoSlider label="Instituciones que confían en Total Kids" logos={logos} />;
}

/** Nuestros clientes: carrusel de instituciones que compran a Total Kids. */
export function Clients({ clients }: { clients: readonly ClientLogo[] | null }) {
  if (clients?.length === 0) return null;
  return (
    <section aria-labelledby="clientes" className="mx-auto max-w-7xl px-4 pb-6 sm:px-6">
      <div className="flex flex-col gap-8 rounded-[28px] bg-surface px-6 py-8 shadow-[0_2px_0_var(--color-border)] sm:rounded-[40px] sm:px-12 sm:py-10">
        <h2
          id="clientes"
          className="text-center text-[clamp(1.875rem,4vw,2.5rem)] leading-[1.08] font-extrabold"
        >
          Nuestros clientes
        </h2>
        <ClientLogos clients={clients} />
      </div>
    </section>
  );
}
