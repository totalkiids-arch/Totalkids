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
  email: "contacto@totalkids.cl",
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
  installments: "Paga en cuotas [CONDICIONES]",
  shippingLeadTime: "Plazos: [TUS PLAZOS]",
  /** Plazo en que Totalmuebles emite y envía la boleta o la factura. */
  invoiceLeadTime: "[N] días hábiles",
  /** Despacho gratis desde este subtotal en CLP (RF-08). null = el cliente aún no lo define. */
  freeShippingThreshold: null as number | null,
  safetyCertification: "Cantos redondeados, pinturas [CERTIFICACIÓN]",
  /** Número de WhatsApp en formato internacional sin "+" (p. ej. "56912345678"). null = no se muestra. */
  whatsapp: "56942083896" as string | null,
} as const;
