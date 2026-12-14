import type { ClientLogo } from "../domain/client-logo";
import type {
  AdminHomeContent,
  HomeContent,
  HomeSlide,
  SlideIllustration,
  SlideTint,
} from "../domain/home-slide";

/** Lo que muestra la portada (GET /home-content); null si la API no responde. */
export interface HomeContentSource {
  current(): Promise<HomeContent | null>;
}

export interface SlideDraft {
  /** Producto vinculado; null = diapositiva de eslogan. */
  productId: string | null;
  eyebrow: string;
  /** Con producto, null = se usa el dato del producto. */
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
  sortOrder: number;
  active: boolean;
}

/** Producto para elegir en el alta de una diapositiva de producto. */
export interface ProductOption {
  id: string;
  name: string;
  categoryName: string;
  price: number | null;
  /** Publicado: si no, la diapositiva queda guardada pero no se ve hasta publicarlo. */
  published: boolean;
}

/** Errores por campo ("form" = general). */
export type FieldErrors = Record<string, string>;

export type SlideResult = { ok: true; slide: HomeSlide } | { ok: false; errors: FieldErrors };

export type ClientResult = { ok: true; client: ClientLogo } | { ok: false; errors: FieldErrors };

/** Cambios de un cliente; solo los campos presentes. */
export interface ClientPatch {
  name?: string;
  sortOrder?: number;
  active?: boolean;
}

/** Portada en el panel (/admin/home-slides y /admin/home-settings, solo Administrador). */
export interface HomeAdmin {
  get(): Promise<AdminHomeContent>;
  save(id: string | null, draft: SlideDraft): Promise<SlideResult>;
  setActive(id: string, active: boolean): Promise<SlideResult>;
  remove(id: string): Promise<FieldErrors | null>;
  setImage(id: string, file: File, alt: string): Promise<SlideResult>;
  removeImage(id: string): Promise<SlideResult>;
  setShowWorkshopMap(show: boolean): Promise<boolean>;
  /** «Nuestros clientes» (/admin/client-logos): todos, también los ocultos. */
  listClients(): Promise<ClientLogo[]>;
  createClient(name: string, file: File): Promise<ClientResult>;
  updateClient(id: string, patch: ClientPatch): Promise<ClientResult>;
  removeClient(id: string): Promise<FieldErrors | null>;
  setClientImage(id: string, file: File): Promise<ClientResult>;
  /** Hasta 8 productos por nombre o SKU (GET /admin/products?q=). */
  searchProducts(q: string): Promise<ProductOption[]>;
}
