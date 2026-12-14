/** Calle y sector del taller, sin la ciudad (dirección postal de schema.org). */
const STREET = "Pueblo Nuevo, Pasaje 4. 01695";
const LOCALITY = "Temuco";

/**
 * Datos de contacto y comerciales del sitio.
 * Los valores entre corchetes son marcadores de la maqueta: los entrega el cliente
 * (PR-04 / CL-02 / CL-03). Al definirlos aquí, se actualizan en todo el sitio.
 */
export const site = {
  name: "Total Kids",
  /** Razón social y RUT del responsable (políticas, datos personales). */
  legalName: "[RAZÓN SOCIAL]",
  rut: "[RUT]",
  tagline: "Aprender jugando",
  description:
    "Mobiliario infantil para hogares, jardines y colegios. Espacios a la medida de los niños.",
  phone: "+56 9 4208 3896",
  /** Consultas generales: es la que se ve en el encabezado, el pie y la ficha. */
  email: "contacto@totalkids.cl",
  /** Pedidos: despacho, cambios, devoluciones y cancelaciones. Envía los correos de la tienda. */
  salesEmail: "ventas@totalkids.cl",
  /** Dirección visible, con la ciudad. */
  address: `${STREET}, ${LOCALITY}`,
  street: STREET,
  /** Ciudad y región del taller (datos de negocio local para Google). */
  locality: LOCALITY,
  region: "Región de La Araucanía",
  hours: "Lunes a domingo, 09:00 – 18:00 hrs.",
  /** El mismo horario, en el formato de schema.org (días en inglés, 24 h). */
  openingHours: {
    days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    opens: "09:00",
    closes: "18:00",
  },
  /** Plazo del despacho a domicilio, desde que se confirma el pago. */
  shippingLeadTime: "3 a 5 días hábiles",
  /** Plazo en que Totalmuebles emite y envía la boleta o la factura. */
  invoiceLeadTime: "3 días hábiles",
  /** Despacho gratis desde este subtotal en CLP (RF-08). null = el cliente aún no lo define. */
  freeShippingThreshold: null as number | null,
  safetyCertification: "Cantos redondeados, pinturas [CERTIFICACIÓN]",
  /** Número de WhatsApp en formato internacional sin "+" (p. ej. "56912345678"). null = no se muestra. */
  whatsapp: "56942083896" as string | null,
  /** Contenedor de Google Tag Manager (Google Analytics). null = no se carga. Solo en la tienda. */
  googleTagManagerId: "GTM-PQS3LMNV" as string | null,
  /** Redes sociales: dirección completa (https://…). null = el ícono se ve, pero sin enlace. */
  instagram: null as string | null,
  facebook: null as string | null,
} as const;

/** Dirección del taller tal como la busca Google Maps. */
const MAPS_QUERY = encodeURIComponent(`${site.address}, ${site.region}, Chile`);

/** Enlace «Cómo llegar» (abre Google Maps). */
export const MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${MAPS_QUERY}`;

/** Mapa incrustable del taller (Google Maps, sin clave de API). */
export const MAPS_EMBED_URL = `https://www.google.com/maps?q=${MAPS_QUERY}&output=embed&hl=es`;
