/**
 * Textos de «Quiénes somos» (/nosotros) que entrega el cliente. Es el único
 * archivo que hay que editar para completar la página. Dominio puro.
 *
 * Los valores entre corchetes son marcadores, igual que en shared/config/site.ts:
 * se ven tal cual en la página hasta que el cliente entregue el dato. No se
 * inventan fechas, nombres ni historias.
 */

export interface AboutHistory {
  /** Año en que abrió el taller, p. ej. "2008". null = no se muestra. */
  foundedYear: string | null;
  /** Quiénes fundaron el taller, p. ej. "Ana y Luis Pérez". null = no se muestra. */
  founders: string | null;
  /** Párrafos de la historia: cómo empezó el taller y cómo creció. */
  paragraphs: readonly string[];
}

export const ABOUT_HISTORY: AboutHistory = {
  foundedYear: null,
  founders: null,
  paragraphs: [
    "Total Kids nació dentro de Totalmuebles, nuestro taller de muebles en Temuco. Cada vez más familias, jardines infantiles y colegios nos pedían piezas pensadas para los más chicos: mesas a su altura, camas bajas y estantes que pudieran alcanzar solos.",
    "Así decidimos darles una línea propia. Total Kids une lo que aprendimos en el taller, como el trabajo con madera nativa, las uniones firmes y las terminaciones cuidadas, con una mirada nueva: muebles que acompañan el juego, la autonomía y el crecimiento de cada niño, inspirados en Montessori y Pikler.",
    "Seguimos trabajando en el mismo taller de Totalmuebles, que además emite tus boletas y facturas. Cada pieza se fabrica en Temuco y la revisamos antes de entregarla, porque sabemos que va a estar en un lugar importante: donde los niños aprenden jugando.",
  ],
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
