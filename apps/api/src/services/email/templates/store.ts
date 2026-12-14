/**
 * Datos de contacto de la tienda para el pie de los correos a clientes. Son los
 * mismos de la web (apps/web/src/shared/config/site.ts): si cambian allá,
 * actualízalos aquí también.
 *
 * - ventas@: pedidos, despacho, cambios, devoluciones y cancelaciones (también
 *   envía los correos, así que responder un correo llega a ventas).
 * - contacto@: consultas generales y proyectos a medida.
 */
export const STORE = {
  salesEmail: "ventas@totalkids.cl",
  generalEmail: "contacto@totalkids.cl",
  phone: "+56 9 4208 3896",
  /** WhatsApp en formato internacional sin "+". */
  whatsapp: "56942083896",
  workshop: "Pueblo Nuevo, Pasaje 4. 01695, Temuco",
  hours: "Lunes a domingo, 09:00 a 18:00 hrs.",
} as const;

export const STORE_WHATSAPP_URL = `https://wa.me/${STORE.whatsapp}`;

/** «ventas@totalkids.cl o WhatsApp +56 9 4208 3896»: para las notas de «¿Dudas?». */
export const STORE_SALES_CONTACT = `${STORE.salesEmail} o por WhatsApp al ${STORE.phone}`;
