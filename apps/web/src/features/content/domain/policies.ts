import { site } from "@/shared/config/site";

/**
 * Políticas de la tienda (/politicas), redactadas según la ley chilena:
 * Ley 19.496 de protección al consumidor (retracto en compras a distancia,
 * art. 3 bis; garantía legal de 6 meses, arts. 20 y 21; comunicaciones
 * promocionales, art. 28 B) y Ley 21.719 de protección de datos personales.
 *
 * Los datos del negocio salen de `site` (shared/config/site.ts): los que siguen
 * entre corchetes los entrega Total Kids. Conviene que un abogado revise el
 * texto antes de publicar.
 *
 * Los ids son anclas públicas: el pie de página, el checkout, el asistente y
 * los formularios enlazan a /politicas#<id>. No cambiarlos sin actualizar esos
 * enlaces.
 */

/** Ícono de cada sección: la UI lo traduce a un componente. */
export type PolicyIcon = "doc" | "card" | "truck" | "return" | "tool" | "tag" | "box" | "user";

/** Un párrafo, o una lista con viñetas. */
export type PolicyBlock = string | { readonly list: readonly string[] };

export interface PolicySection {
  id: string;
  title: string;
  icon: PolicyIcon;
  /** Lo esencial en una frase, destacado al inicio de la sección. */
  summary: string;
  body: readonly PolicyBlock[];
}

/** Fecha de la versión vigente (AAAA-MM-DD). Actualizarla al cambiar el texto. */
export const POLICIES_UPDATED = "2026-12-03";

/** Lo más importante, en tarjetas sobre el contenido. */
export const POLICY_HIGHLIGHTS = [
  {
    icon: "return",
    title: "10 días para retractarte",
    text: "Desde que recibes tu compra.",
    href: "#cambios",
  },
  {
    icon: "tool",
    title: "6 meses de garantía legal",
    text: "Reparación, cambio o devolución.",
    href: "#garantia",
  },
  {
    icon: "card",
    title: "Pago seguro con Flow",
    text: "No guardamos datos de tu tarjeta.",
    href: "#compra",
  },
  {
    icon: "truck",
    title: "Retiro sin costo",
    text: "O despacho según tu comuna.",
    href: "#despacho",
  },
] as const satisfies readonly { icon: PolicyIcon; title: string; text: string; href: string }[];

const freeShipping =
  site.freeShippingThreshold === null
    ? null
    : `Las compras desde $${site.freeShippingThreshold.toLocaleString("es-CL")} tienen despacho gratis a las zonas habilitadas.`;

export const POLICY_SECTIONS = [
  {
    id: "terminos",
    title: "Términos de uso",
    icon: "doc",
    summary: "Al comprar en este sitio aceptas estas condiciones, que se rigen por la ley chilena.",
    body: [
      `Este sitio es operado por ${site.legalName}, RUT ${site.rut}, con domicilio en ${site.address} (en adelante, «${site.name}»).`,
      "Estas condiciones aplican a todas las compras hechas en el sitio y complementan tus derechos como consumidor: ninguna de ellas los limita.",
      {
        list: [
          "Las fotos son referenciales. Al ser muebles de madera, la veta y el tono pueden variar levemente entre piezas, y los colores pueden verse distintos según tu pantalla.",
          "Las medidas indicadas en cada producto son aproximadas, con una tolerancia de ±1 cm.",
          `Los textos, fotos, diseños y la marca ${site.name} nos pertenecen y no se pueden copiar sin autorización.`,
          "Podemos actualizar estas políticas. Cada compra se rige por la versión vigente al momento de pagarla.",
        ],
      },
      "Si tienes un reclamo y no logramos resolverlo contigo, puedes acudir al SERNAC (sernac.cl).",
    ],
  },
  {
    id: "compra",
    title: "Compra, precios y pago",
    icon: "card",
    summary:
      "Precios en pesos chilenos con IVA incluido. Pagas en línea, en la página segura de Flow.",
    body: [
      {
        list: [
          "Todos los precios están en pesos chilenos (CLP) e incluyen IVA.",
          "Algunos muebles cambian de precio según el color o la terminación: verás el precio de cada opción antes de agregarla al carro.",
          "Antes de pagar, el resumen muestra productos, extras, descuentos y el costo de despacho.",
          "Las ofertas valen por el plazo indicado o hasta agotar el stock informado.",
        ],
      },
      `El pago se hace en Flow con tarjetas de débito, crédito y otros medios que Flow habilite. ${site.name} no recibe ni guarda los datos de tu tarjeta.`,
      "Tu compra queda confirmada cuando Flow aprueba el pago. Te llega un correo con el número de pedido (TK-…), con el que puedes seguirlo en «Seguimiento».",
      "Los productos sin stock se fabrican a pedido: el plazo de fabricación se indica en la ficha del producto.",
    ],
  },
  {
    id: "despacho",
    title: "Despacho y retiro",
    icon: "truck",
    summary:
      "Retira gratis en nuestro taller o pide despacho: el costo y el plazo dependen de tu comuna.",
    body: [
      "Despacho a domicilio:",
      {
        list: [
          "Al comprar, con tu comuna, te mostramos la tarifa y el plazo de entrega de tu zona.",
          ...(freeShipping ? [freeShipping] : []),
          "Si tu comuna queda «a coordinar», no se cobra despacho en el pago: te contactamos para acordar costo y fecha antes de enviarlo.",
          "Debe recibir una persona adulta. Revisa el embalaje al recibir y anota cualquier daño visible en la guía de despacho.",
          "Los muebles pueden llegar desarmados, con sus instrucciones. Si prefieres, contrata el servicio de armado.",
        ],
      },
      "Retiro en taller, sin costo:",
      {
        list: [
          `Dirección: ${site.address}.`,
          `Horario: ${site.hours}.`,
          "Te avisamos por correo cuando tu pedido esté listo. Trae tu número de pedido y tu carnet, o envía a alguien con esos datos.",
        ],
      },
    ],
  },
  {
    id: "cambios",
    title: "Retracto y cambios",
    icon: "return",
    summary:
      "Tienes 10 días desde que recibes tu compra para arrepentirte, si el producto está sin uso.",
    body: [
      "Como compraste a distancia, la ley te da derecho a retractarte dentro de 10 días desde que recibes el producto (art. 3 bis de la Ley 19.496). En el mismo plazo puedes pedir un cambio por otro producto o color, pagando o recibiendo la diferencia.",
      "Para retractarte o cambiar:",
      {
        list: [
          `Escríbenos a ${site.email} con tu número de pedido.`,
          "El producto debe estar sin uso, sin armar y con su embalaje, piezas y accesorios completos.",
          "Si ya fue despachado, el costo de devolverlo es tuyo, salvo que haya llegado con fallas o no corresponda a lo que compraste.",
        ],
      },
      "No aplica a muebles fabricados a medida o personalizados según tus indicaciones.",
      "Al aprobar el retracto te devolvemos lo pagado, incluido el despacho, en el mismo medio de pago y antes de 45 días.",
    ],
  },
  {
    id: "garantia",
    title: "Garantía legal",
    icon: "tool",
    summary:
      "Si tu mueble tiene una falla de fabricación, tienes 6 meses para pedir reparación, cambio o devolución.",
    body: [
      "Todos nuestros productos tienen la garantía legal de 6 meses desde que los recibes (arts. 20 y 21 de la Ley 19.496). Si el mueble tiene una falla de fabricación o no sirve para su uso, tú eliges entre:",
      {
        list: [
          "La reparación gratuita.",
          "El cambio por otro igual.",
          "La devolución de lo pagado.",
        ],
      },
      "Para pedirla, completa «Solicitar ayuda o garantía» con tu número de pedido y fotos de la falla. Si hace falta, coordinamos una visita o el retiro del mueble sin costo para ti.",
      "La garantía no cubre daños por mal uso, golpes, humedad o calor directo, armado sin seguir las instrucciones, modificaciones hechas por terceros ni el desgaste normal.",
    ],
  },
  {
    id: "factura",
    title: "Boleta y factura",
    icon: "tag",
    summary: "Eliges boleta o factura al comprar. Las emite Totalmuebles y llegan a tu correo.",
    body: [
      `Total Kids es parte de Totalmuebles: los documentos tributarios se emiten a nombre de Totalmuebles. Si eliges boleta, te la enviamos al correo dentro de ${site.invoiceLeadTime} desde la confirmación del pago.`,
      `Si necesitas factura, ingresa la razón social, el RUT, el giro y el correo de la empresa en el checkout. La emitimos y enviamos dentro de ${site.invoiceLeadTime} desde la confirmación del pago.`,
      "Revisa bien los datos: una vez emitida, la factura solo se puede corregir anulándola con una nota de crédito.",
    ],
  },
  {
    id: "cancelaciones",
    title: "Cancelaciones y reembolsos",
    icon: "box",
    summary:
      "Puedes cancelar antes del despacho o del retiro. Te devolvemos el dinero en el mismo medio de pago.",
    body: [
      {
        list: [
          `Para cancelar, escríbenos a ${site.email} con tu número de pedido antes de que salga a despacho o lo retires.`,
          "Si un mueble fabricado a medida ya comenzó a fabricarse, la cancelación queda sujeta a acuerdo.",
          "Si no podemos cumplir tu pedido (por ejemplo, por falta de material), te avisamos y te devolvemos el total.",
        ],
      },
      "Los reembolsos no son automáticos: los hacemos al mismo medio de pago y te enviamos el detalle (monto, fecha y referencia). El plazo en que se refleja depende de tu banco o de Flow.",
    ],
  },
  {
    id: "privacidad",
    title: "Privacidad y newsletter",
    icon: "user",
    summary: "Usamos tus datos solo para tu pedido y lo que autorices. Nunca los vendemos.",
    body: [
      `El responsable de tus datos es ${site.legalName}, RUT ${site.rut}. Los tratamos según la Ley 21.719 de protección de datos personales.`,
      "Qué datos pedimos y para qué:",
      {
        list: [
          "Nombre, RUT, correo, teléfono y dirección: para procesar tu pedido, despacharlo, emitir el documento tributario y contactarte sobre él.",
          "Datos de tus solicitudes de servicio o garantía: para atenderlas.",
          "Tu correo para el newsletter: solo si lo autorizas aparte.",
        ],
      },
      "Solo los compartimos con quienes nos ayudan a cumplir tu pedido: Flow (pago), la empresa de transporte (despacho) y nuestro proveedor de documentos tributarios. Nunca los vendemos ni los cedemos con fines publicitarios.",
      "Guardamos los datos de compra por el plazo que exige la ley tributaria y los de solicitudes mientras sean necesarios para atenderlas.",
      `Puedes pedir acceso, rectificación, supresión, oposición, portabilidad o bloqueo de tus datos escribiendo a ${site.email}.`,
      "Newsletter: la casilla nunca viene marcada. Cada correo trae un enlace para darte de baja, y también puedes hacerlo en «Gestionar suscripción».",
    ],
  },
] as const satisfies readonly PolicySection[];

export type PolicyId = (typeof POLICY_SECTIONS)[number]["id"];
