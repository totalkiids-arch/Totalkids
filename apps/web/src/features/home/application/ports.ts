import type { HomeContent, HomeSlide, SlideIllustration, SlideTint } from "../domain/home-slide";

/** Lo que muestra la portada (GET /home-content); null si la API no responde. */
export interface HomeContentSource {
  current(): Promise<HomeContent | null>;
}

export interface SlideDraft {
  eyebrow: string;
  title: string;
  highlight: string;
  body: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string | null;
  secondaryHref: string | null;
  bubble: string | null;
  tint: SlideTint;
  illustration: SlideIllustration | null;
  sortOrder: number;
  active: boolean;
}

/** Errores por campo ("form" = general). */
export type FieldErrors = Record<string, string>;

export type SlideResult = { ok: true; slide: HomeSlide } | { ok: false; errors: FieldErrors };

/** Portada en el panel (/admin/home-slides y /admin/home-settings, solo Administrador). */
export interface HomeAdmin {
  get(): Promise<HomeContent>;
  save(id: string | null, draft: SlideDraft): Promise<SlideResult>;
  setActive(id: string, active: boolean): Promise<SlideResult>;
  remove(id: string): Promise<FieldErrors | null>;
  setImage(id: string, file: File, alt: string): Promise<SlideResult>;
  removeImage(id: string): Promise<SlideResult>;
  setShowWorkshopMap(show: boolean): Promise<boolean>;
}
