import type { Route } from "next";

import { FeaturedProducts, listFeaturedProducts } from "@/features/catalog";
import { StoreBanners } from "@/features/content";
import { campaignFor, getStoreTheme, SeasonalHeroScene } from "@/features/themes";
import { listHomeWorks } from "@/features/works";

import { Clients } from "./sections/clients";
import { Hero, type HeroSlideData } from "./sections/hero";
import { Institutions } from "./sections/institutions";
import { Philosophy } from "./sections/philosophy";
import { ShopByLevel } from "./sections/shop-by-level";
import { StateSupplier } from "./sections/state-supplier";
import { TrustStrip } from "./sections/trust-strip";
import { getHomeContent } from "../container";
import { WorkshopMap } from "./sections/workshop-map";

/** Tienda y compra · Inicio. Réplica de la portada de la maqueta aprobada. */
export async function HomeScreen() {
  const [featured, theme, works, home] = await Promise.all([
    listFeaturedProducts(),
    getStoreTheme(),
    // Trabajos realizados del panel (hasta 3), al final del carrusel; vacío si la API no responde.
    listHomeWorks(),
    // Carrusel y mapa editables en el panel (Portada); null si la API no responde.
    getHomeContent(),
  ]);
  return (
    <>
      <Hero campaignSlide={campaignSlide(theme)} works={works} slides={home?.slides ?? []} />
      {/* Banners publicados desde el panel (RF-28); nada si no hay o la API no responde. */}
      <StoreBanners />
      <TrustStrip />
      <StateSupplier />
      {/* Clientes junto a los sellos de compra pública: confianza antes del catálogo. */}
      {/* Logos editables en el panel (Portada); los de siempre si la API no responde. */}
      <Clients clients={home ? home.clients : null} />
      <ShopByLevel />
      <FeaturedProducts products={featured} />
      <Philosophy />
      <Institutions />
      {/* «Visítanos en nuestro taller»: se oculta desde el panel (Portada). */}
      {home?.showWorkshopMap === false ? null : <WorkshopMap />}
    </>
  );
}

/** Diapositiva de la campaña vigente, ilustrada con el animalito disfrazado. */
function campaignSlide(theme: Parameters<typeof campaignFor>[0]): HeroSlideData | undefined {
  const campaign = campaignFor(theme);
  if (!campaign) return undefined;
  const id = campaign.id;
  return {
    id: `campana-${id}`,
    animal: "Nuestro amigo",
    background: "seasonal-hero",
    eyebrow: campaign.eyebrow,
    title: campaign.heroTitle,
    highlight: campaign.heroHighlight,
    highlightClass: "text-brand-red",
    body: campaign.heroBody,
    primary: { href: campaign.cta.href as Route, label: campaign.cta.label },
    bubble: campaign.bubble,
    sceneLabel: campaign.sceneLabel,
    Scene: ({ className, label }) => (
      <SeasonalHeroScene theme={id} label={label} className={className} />
    ),
  };
}
