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
  email: "[TU CORREO]",
  address: "Pueblo Nuevo, Pasaje 4. 01695",
  hours: "Lunes a domingo, 09:00 – 18:00 hrs.",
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
