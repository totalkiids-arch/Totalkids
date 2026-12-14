import type { ClientLogo } from "./client-logo";

/**
 * Portada editable: diapositivas del carrusel y mapa del taller (sección
 * «Portada» del panel). Dominio puro: sin React, Next.js ni red.
 */

export const SLIDE_TINTS = ["amarillo", "rojo", "verde", "morado", "azul", "crema"] as const;
export const SLIDE_ILLUSTRATIONS = ["jirafa", "leon", "elefante", "oso", "mono"] as const;
export type SlideTint = (typeof SLIDE_TINTS)[number];
export type SlideIllustration = (typeof SLIDE_ILLUSTRATIONS)[number];

export const SLIDE_TINT_LABEL: Record<SlideTint, string> = {
  amarillo: "Amarillo",
  rojo: "Rosado",
  verde: "Verde",
  morado: "Lila",
  azul: "Celeste",
  crema: "Crema",
};

export const SLIDE_ILLUSTRATION_LABEL: Record<SlideIllustration, string> = {
  jirafa: "Jirafa pintando un librero",
  leon: "León clavando una cama casita",
  elefante: "Elefante pintando una mesa",
  oso: "Oso ordenando cubos",
  mono: "Mono lijando una silla",
};

/** Fondo de la diapositiva y color del texto destacado (todos cumplen AA sobre blanco). */
export const SLIDE_TINT_CLASS: Record<SlideTint, { background: string; highlight: string }> = {
  amarillo: { background: "bg-soft-yellow", highlight: "text-brand-red" },
  rojo: { background: "bg-soft-red", highlight: "text-brand-purple" },
  verde: { background: "bg-soft-green", highlight: "text-brand-green" },
  morado: { background: "bg-soft-purple", highlight: "text-brand-purple" },
  azul: { background: "bg-soft-blue", highlight: "text-brand-blue" },
  crema: { background: "bg-cream", highlight: "text-brand-red" },
};

export const SLIDE_LIMITS = {
  eyebrow: 60,
  title: 60,
  highlight: 40,
  body: 300,
  label: 40,
  href: 200,
  bubble: 80,
  alt: 160,
} as const;
export const HOME_SLIDES_MAX = 10;
/** Diapositivas de producto visibles a la vez (lo controla también la API). */
export const PRODUCT_SLIDES_MAX = 3;

/** Producto vinculado a una diapositiva (datos del catálogo). */
export interface SlideProduct {
  id: string;
  slug: string;
  name: string;
  summary: string | null;
  price: number | null;
  compareAtPrice: number | null;
  priceVaries: boolean;
  onSale: boolean;
  image: { src: string; alt: string; width: number | null; height: number | null } | null;
  /** true en la tienda; en el panel, si el producto se ve en la tienda. */
  visible: boolean;
}

export interface HomeSlide {
  id: string;
  sortOrder: number;
  active: boolean;
  eyebrow: string;
  title: string | null;
  highlight: string | null;
  body: string | null;
  primaryLabel: string | null;
  primaryHref: string | null;
  secondaryLabel: string | null;
  secondaryHref: string | null;
  bubble: string | null;
  tint: SlideTint;
  illustration: SlideIllustration | null;
  image: { src: string; alt: string; width: number | null; height: number | null } | null;
  /** Producto vinculado: sus datos reemplazan a los textos vacíos. */
  product: SlideProduct | null;
}

export interface HomeContent {
  slides: HomeSlide[];
  showWorkshopMap: boolean;
  /** Logos visibles de «Nuestros clientes»; null = la API no los informó. */
  clients: ClientLogo[] | null;
}

/** Lo que edita el panel en /admin/home-slides (los clientes van aparte). */
export type AdminHomeContent = Omit<HomeContent, "clients">;

export const isSlideTint = (v: string): v is SlideTint =>
  (SLIDE_TINTS as readonly string[]).includes(v);
export const isSlideIllustration = (v: string): v is SlideIllustration =>
  (SLIDE_ILLUSTRATIONS as readonly string[]).includes(v);

/** Ruta interna de la tienda: empieza con «/», sin espacios ni enlaces externos. */
export function isInternalPath(href: string): boolean {
  if (href.length === 0 || href.length > SLIDE_LIMITS.href) return false;
  if (!href.startsWith("/") || href.startsWith("//") || href.includes("\\")) return false;
  // eslint-disable-next-line no-control-regex
  return !/[\s\u0000-\u001f\u007f]/.test(href);
}

const CLP = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
});

export const formatSlidePrice = (amount: number) => CLP.format(amount);

/** «Desde $129.990», «$129.990» o «Consultar precio». */
export function productPriceLabel(p: Pick<SlideProduct, "price" | "priceVaries">): string {
  if (p.price === null) return "Consultar precio";
  return p.priceVaries ? `Desde ${formatSlidePrice(p.price)}` : formatSlidePrice(p.price);
}

/** Ficha del producto en la tienda. */
export const productPath = (slug: string) => `/producto/${slug}` as const;

/** Nombre de la diapositiva en el panel: su título o el del producto. */
export function slideHeading(slide: HomeSlide): string {
  return `${slide.title ?? slide.product?.name ?? ""} ${slide.highlight ?? ""}`.trim();
}
