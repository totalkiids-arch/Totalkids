/**
 * Textos de cada categoría para buscadores y para su página (`/catalogo/<slug>`):
 * título, descripción (meta description, hasta ~160 caracteres), bajada de la
 * cabecera e introducción. Una categoría agregada desde el panel sin texto
 * propio usa uno genérico armado con su nombre.
 *
 * Los textos describen solo lo que la tienda fabrica de verdad (ver los
 * productos de cada categoría); al cambiar el catálogo, revisarlos.
 */

export interface CategoryCopy {
  /** Título de la página, sin el " | Total Kids" que agrega la plantilla. */
  title: string;
  /** Meta description: lo que Google muestra bajo el título. */
  description: string;
  /** Bajada de la cabecera del catálogo. */
  lead: string;
  /** Párrafos de la introducción; vacío = sin sección. */
  intro: readonly string[];
}

/** Bajada del catálogo sin categoría (y de una categoría sin texto propio). */
export const CATALOG_LEAD =
  "Mesas, camas, libreros y organizadores pensados para aprender jugando.";

const COPY: Record<string, CategoryCopy> = {
  cunas: {
    title: "Cunas y camas infantiles de madera",
    description:
      "Cunas de coigüe, cunas normadas JUNJI, camarotes, camas Montessori y colchones para sala cuna. Fabricadas en nuestro taller de Temuco.",
    lead: "Cunas y camas para dormir seguro, en casa o en la sala cuna.",
    intro: [
      "Fabricamos en nuestro taller de Temuco cunas y camas infantiles para hogares, jardines infantiles y salas cuna: desde la cuna de coigüe y la cuna baja normada JUNJI hasta cunas camarote, cunas móviles y la cuna de evacuación para emergencias. Para los más grandes, la cama Montessori tipo jeep les permite subir y bajar solos.",
      "Las cunas de la línea JUNJI se complementan con colchones impermeables y mallas de cuna. Si un modelo no tiene stock, lo fabricamos a pedido; coordinamos el despacho o puedes retirarlo en el taller.",
    ],
  },
  mesas: {
    title: "Mesas infantiles para jardín, sala cuna y hogar",
    description:
      "Mesas para párvulos y sala cuna, mesas circulares, de inclusión y con escotadura, sets de mesa y sillas y escritorios docentes. Taller en Temuco.",
    lead: "Mesas a la altura de los niños, para jugar, comer y aprender.",
    intro: [
      "Nuestras mesas infantiles están pensadas para el trabajo en grupo de jardines infantiles y colegios, y también para el rincón de juego en casa. Hay mesas para sala cuna y nivel medio, mesas circulares, mesas con escotadura y mesas de inclusión, además de sets de mesa y sillas con repisero.",
      "Para el equipo educativo ofrecemos escritorios docentes y atriles graduables de la línea JUNJI. Todo se fabrica en nuestro taller de Temuco y, como somos proveedores del Estado, las instituciones también pueden comprarnos vía ChileCompra.",
    ],
  },
  sillas: {
    title: "Sillas infantiles de madera y sillas para aula",
    description:
      "Sillas para sala cuna y párvulos, sillas nido, de comer y bacinicas, sillas con forma de animales y sillas de aula para adultos. Fabricadas en Temuco.",
    lead: "Sillas firmes y a su medida, desde la sala cuna hasta el aula.",
    intro: [
      "Tenemos sillas para cada etapa: sillas de sala cuna, sillas nido, sillas de comer con altura regulable, sillas bacinica y sillas de párvulo para nivel medio, muchas de ellas en madera de coigüe. Las sillas infantiles con forma de elefante, león o zorro son las favoritas para los cuartos de juego.",
      "Para jardines infantiles y salas de clases fabricamos además bancas, pisos y sillas de aula para adultos de la línea JUNJI, pensadas para el equipo educativo.",
    ],
  },
  mudadores: {
    title: "Mudadores y escabeles para sala cuna y hogar",
    description:
      "Mudadores de sala cuna con lateral y colchón, mudadores de pared plegables, de esquina y con espacios de guardado, más escabeles y escaleras infantiles.",
    lead: "Mudadores cómodos y seguros para el adulto y el bebé.",
    intro: [
      "Un buen mudador hace más fácil el día a día en la sala cuna y en casa. Fabricamos muebles mudadores con lateral y colchón para sala cuna y niveles medios, mudadores de esquina, mudadores con 12 espacios de guardado y modelos plegables de pared para espacios pequeños.",
      "En esta categoría también están los escabeles de 2 y 3 peldaños y la escalera didáctica, que ayudan a los niños a alcanzar el lavamanos o el mudador con autonomía.",
    ],
  },
  almacenamiento: {
    title: "Estantes, libreros y muebles de almacenamiento infantil",
    description:
      "Libreros Montessori, estantes modulares, baúles, lockers, percheros y roperos infantiles para ordenar salas y dormitorios. Hechos en Temuco.",
    lead: "Todo en su lugar y al alcance de los niños.",
    intro: [
      "El orden también se aprende. Nuestros libreros Montessori, estantes modulares y organizadores dejan juguetes y materiales a la altura de los niños, para que los saquen y los guarden solos. Para el dormitorio hay roperos infantiles, baúles y contenedores de madera.",
      "Para jardines infantiles y salas cuna fabricamos lockers, percheros de aula, cajoneras y estantes docentes de la línea JUNJI, además de estanterías organizadoras de hasta 20 espacios.",
    ],
  },
  "montessori-pikler": {
    title: "Muebles y material Montessori y Pikler de madera",
    description:
      "Triángulo Pikler, rampa, cubos, escalera puente, barra y túnel con espejo Montessori para el movimiento libre de los niños. Fabricados en Temuco.",
    lead: "Material de madera para moverse, trepar y descubrir con libertad.",
    intro: [
      "Los enfoques Montessori y Pikler confían en que los niños aprenden moviéndose con libertad. Por eso fabricamos en madera el triángulo Pikler, la rampa, el resbalín didáctico, los cubos y la escalera puente, que se combinan entre sí para crear recorridos de juego en casa o en el aula.",
      "Completan la línea la barra Montessori y el túnel de madera con espejo, para que los bebés se pongan de pie y se reconozcan. Todo se fabrica en nuestro taller de Temuco.",
    ],
  },
  junji: {
    title: "Línea JUNJI: mobiliario normado para jardines infantiles",
    description:
      "Cunas, mesas, sillas, mudadores y estantes según la norma JUNJI para salas cuna y jardines infantiles. Proveedores del Estado vía ChileCompra.",
    lead: "Mobiliario para salas cuna y jardines infantiles, según la norma JUNJI.",
    intro: [
      "La línea JUNJI reúne el mobiliario que fabricamos para salas cuna, jardines infantiles y niveles medios según la norma de la Junta Nacional de Jardines Infantiles: cunas, mesas de párvulo, sillas, mudadores, lockers y estantes.",
      "Somos proveedores del Estado y vendemos a instituciones públicas vía ChileCompra. Si necesitas equipar un establecimiento completo, escríbenos y preparamos la cotización.",
    ],
  },
};

/** Textos de una categoría; uno genérico si no tiene propios (p. ej. una nueva del panel). */
export function categoryCopy(category: { slug: string; label: string }): CategoryCopy {
  return (
    COPY[category.slug] ?? {
      title: `${category.label}: muebles infantiles`,
      description: `${category.label} de Total Kids: muebles infantiles fabricados en nuestro taller de Temuco para hogares, jardines infantiles y colegios.`,
      lead: CATALOG_LEAD,
      intro: [],
    }
  );
}
