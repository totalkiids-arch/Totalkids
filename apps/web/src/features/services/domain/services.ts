/**
 * Servicios especiales que ofrece Total Kids (RF-24). Dominio puro.
 *
 * El id es estable: viaja en la URL (`/servicios/solicitar?servicio=diseno`) y
 * queda guardado en la solicitud. Un servicio que deja de ofrecerse queda con
 * `offered: false` en vez de borrarse: el panel sigue leyendo sus solicitudes antiguas. Los precios entre corchetes son marcadores de
 * la maqueta: los define el cliente (CL-02).
 */
/**
 * Plazo de respuesta que se promete al enviar una solicitud. Igual que el de
 * los correos de la API (RESPONSE_TIME); provisional hasta que el cliente lo defina.
 */
export const RESPONSE_TIME = "2 días hábiles";

export const SERVICES = [
  {
    id: "armado",
    offered: false,
    title: "Armado e instalación",
    description: "Llevamos tus muebles, los armamos y fijamos a la pared para mayor seguridad.",
    points: ["Anclaje antivuelco incluido", "Retiro de embalajes"],
    price: "Cotización a medida",
  },
  {
    id: "diseno",
    offered: true,
    title: "Diseño de espacios",
    description: "Proyectamos dormitorios y salas de juego Montessori a la medida de tu hogar.",
    points: ["Plano y propuesta de colores", "Lista de muebles por edad"],
    price: "Cotización a medida",
  },
  {
    id: "personalizacion",
    offered: true,
    title: "Personalización",
    description: "Nombres grabados, letras de colores y combinaciones únicas para cada niño.",
    points: ["Grabado en techos y cabeceras", "Paleta de colores a elección"],
    price: "Cotización a medida",
  },
  {
    id: "instituciones",
    offered: true,
    title: "Jardines y colegios",
    description: "Equipamiento completo de salas: mesas grupales, sillas apilables y casilleros.",
    points: ["Cotización formal con factura", "Visita técnica"],
    price: "Cotización a medida",
  },
  {
    id: "regalos",
    offered: false,
    title: "Lista de regalos y Gift Card",
    description: "Arma tu lista para baby shower o cumpleaños y deja que la familia elija.",
    points: ["Link para compartir", "Gift Card digital"],
    price: "Sin costo",
  },
  {
    id: "garantia",
    offered: true,
    title: "Garantía y mantención",
    description: "Revisamos, ajustamos y renovamos piezas para que tus muebles crezcan con ellos.",
    points: ["Ajuste de alturas", "Repuestos originales"],
    price: "Cotización a medida",
  },
] as const;

export type Service = (typeof SERVICES)[number];
export type ServiceId = Service["id"];

export function isServiceId(value: unknown): value is ServiceId {
  return typeof value === "string" && SERVICES.some((s) => s.id === value);
}

export function findService(id: ServiceId): Service {
  return SERVICES.find((s) => s.id === id) ?? SERVICES[0];
}

/** Servicios que la tienda ofrece hoy (los retirados solo existen para el panel). */
export type OfferedService = Extract<Service, { offered: true }>;
export type OfferedServiceId = OfferedService["id"];

export const OFFERED_SERVICES: readonly OfferedService[] = SERVICES.filter(
  (s): s is OfferedService => s.offered,
);

/** ¿Se puede pedir este servicio hoy desde la tienda? */
export function isOfferedServiceId(value: unknown): value is OfferedServiceId {
  return typeof value === "string" && OFFERED_SERVICES.some((s) => s.id === value);
}

/** Pasos del servicio ("Así de fácil, como contar 1, 2, 3… ¡4!"). */
export const SERVICE_STEPS = [
  { title: "Cuéntanos", text: "Llena el formulario o escríbenos." },
  { title: "Te asesoramos", text: "Te proponemos muebles y medidas según la edad." },
  { title: "Agendamos", text: "Coordinamos contigo la fecha de entrega." },
  { title: "¡A jugar!", text: "Dejamos el espacio listo y limpio." },
] as const;
