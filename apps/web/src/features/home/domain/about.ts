/**
 * Textos de «Quiénes somos» (/nosotros) que entrega el cliente. Es el único
 * archivo que hay que editar para completar la página. Dominio puro.
 *
 * Los valores entre corchetes son marcadores, igual que en shared/config/site.ts:
 * se ven tal cual en la página hasta que el cliente entregue el dato. No se
 * inventan fechas, nombres ni historias.
 */

export interface AboutHistory {
  /** Año en que abrió el taller, p. ej. "2008". */
  foundedYear: string;
  /** Quiénes fundaron el taller, p. ej. "Ana y Luis Pérez". */
  founders: string;
  /** Párrafos de la historia: cómo empezó el taller y cómo creció. */
  paragraphs: readonly string[];
}

export const ABOUT_HISTORY: AboutHistory = {
  foundedYear: "[AÑO DE FUNDACIÓN]",
  founders: "[NOMBRE DE LOS FUNDADORES]",
  paragraphs: ["[HISTORIA DEL TALLER]"],
};

export interface Testimonial {
  /** Lo que dijo la persona, textual y con su autorización. */
  quote: string;
  /** Nombre de quien lo dijo. */
  name: string;
  /** Cargo o institución, opcional (p. ej. "Directora, Jardín Los Copihues"). */
  role?: string;
}

/**
 * Testimonios reales de clientes. Vacío = la página no muestra la sección.
 * Solo se agregan testimonios verdaderos y autorizados por quien los dio.
 */
export const ABOUT_TESTIMONIALS: readonly Testimonial[] = [];

/** ¿Hay testimonios para mostrar? (con texto y nombre). */
export function visibleTestimonials(list: readonly Testimonial[]): Testimonial[] {
  return list.filter((item) => item.quote.trim() !== "" && item.name.trim() !== "");
}
