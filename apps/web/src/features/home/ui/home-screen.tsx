import type { Route } from "next";

import { FeaturedProducts, listFeaturedProducts } from "@/features/catalog";
import { StoreBanners } from "@/features/content";
import { campaignFor, getStoreTheme, SeasonalHeroScene } from "@/features/themes";
import { StoreWorks } from "@/features/works";

import { Clients } from "./sections/clients";
import { Hero, type HeroSlideData } from "./sections/hero";
import { Ideas } from "./sections/ideas";
import { Institutions } from "./sections/institutions";
import { NewsletterSignup } from "./sections/newsletter-signup";
import { Philosophy } from "./sections/philosophy";
import { ShopByLevel } from "./sections/shop-by-level";
import { StateSupplier } from "./sections/state-supplier";
import { TrustStrip } from "./sections/trust-strip";

/** Tienda y compra · Inicio. Réplica de la portada de la maqueta aprobada. */
export async function HomeScreen() {
  const [featured, theme] = await Promise.all([listFeaturedProducts(), getStoreTheme()]);
  return (
    <>
      <Hero campaignSlide={campaignSlide(theme)} />
      {/* Banners publicados desde el panel (RF-28); nada si no hay o la API no responde. */}
      <StoreBanners />
      <TrustStrip />
      <StateSupplier />
      <ShopByLevel />
      <FeaturedProducts products={featured} />
      <Philosophy />
      <Institutions />
      {/* Trabajos realizados publicados desde el panel; nada si no hay o la API no responde. */}
      <StoreWorks />
      <Clients />
      <Ideas />
      <NewsletterSignup />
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
