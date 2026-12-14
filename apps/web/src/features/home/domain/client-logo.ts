/**
 * «Nuestros clientes»: logos de las instituciones que compran a Total Kids,
 * editables en el panel (Portada). Dominio puro: sin React, Next.js ni red.
 */

export const CLIENT_NAME_MAX = 120;
export const CLIENT_LOGOS_MAX = 60;
export const CLIENT_ORDER_MAX = 999;

export interface ClientLogo {
  id: string;
  /** Nombre de la institución; es también el texto alternativo del logo. */
  name: string;
  sortOrder: number;
  active: boolean;
  image: { src: string; width: number | null; height: number | null };
}

const origin = (
  id: string,
  name: string,
  file: string,
  width: number,
  height: number,
  order: number,
) => ({
  id,
  name,
  sortOrder: order,
  active: true,
  image: { src: `/clientes/${file}.webp`, width, height },
});

/**
 * Los logos de siempre (también los trae la migración de la API): la tienda
 * los muestra si la API no responde.
 */
export const DEFAULT_CLIENT_LOGOS: readonly ClientLogo[] = [
  origin("temuco-mc", "Temuco, Municipio Ciudadano", "temuco-municipio-ciudadano", 341, 220, 1),
  origin("nueva-imperial", "Municipalidad de Nueva Imperial", "nueva-imperial", 190, 148, 2),
  origin("temuco", "Municipalidad de Temuco", "temuco", 210, 212, 3),
  origin("curarrehue", "Municipalidad de Curarrehue", "curarrehue", 203, 220, 4),
  origin("traiguen", "Municipalidad de Traiguén", "traiguen", 211, 189, 5),
  origin("loncoche", "Municipalidad de Loncoche", "loncoche", 220, 220, 6),
  origin("angol", "Ilustre Municipalidad de Angol", "angol", 293, 113, 7),
  origin("perquenco", "Municipalidad de Perquenco", "perquenco", 209, 209, 8),
  origin("ufro", "Universidad de La Frontera", "ufro", 266, 220, 9),
];
