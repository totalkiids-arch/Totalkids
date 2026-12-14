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
export const POLICIES_UPDATED = "2026-12-12";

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
    title: "Despacho coordinado",
    text: "Te contactamos para acordar fecha y costo.",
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
      "Los despachos se coordinan uno a uno: te contactamos para acordar fecha y costo. También puedes retirar gratis en el taller.",
    body: [
      `El despacho a domicilio demora de ${site.shippingLeadTime} desde que se confirma el pago. Los muebles que se fabrican a pedido toman el plazo indicado en su ficha.`,
      "Despacho a domicilio:",
      {
        list: [
          "Los despachos no son automáticos: cuando tu pedido está listo, te llamamos o escribimos para coordinar el día, el horario y el costo del envío.",
          "Lo entregamos con nuestro propio transporte o con una empresa de transporte que elegimos según tu comuna. Si va por una empresa de transporte, te enviamos el número de seguimiento.",
          "Si tu comuna tiene tarifa fija, la ves en el checkout. Si queda «a convenir», el envío lo pagas tú aparte: no se cobra en el pago con Flow y acordamos el costo contigo antes de enviarlo.",
          ...(freeShipping ? [freeShipping] : []),
        ],
      },
      "Quien entrega tu pedido se encarga de:",
      {
        list: [
          "Entregarlo en la dirección que indicaste en el pedido.",
          "Revisar contigo, a la vista, el estado del embalaje y del mueble para dejar constancia de cualquier daño.",
          "No está autorizado para armar ni instalar muebles.",
        ],
      },
      "Debe recibir una persona adulta. Si ves algún daño, anótalo en la guía de despacho o avísanos el mismo día con fotos.",
      "Retiro en taller, sin costo:",
      {
        list: [
          `Dirección: ${site.address}.`,
          `Horario: ${site.hours}.`,
          "Te avisamos por correo cuando tu pedido esté listo. Trae tu número de pedido y tu carnet, o envía a alguien con esos datos.",
          "Guardamos tu pedido hasta 60 días desde ese aviso. Como no contamos con bodegaje, pasado ese plazo te contactamos para coordinar su entrega.",
        ],
      },
      `Para más información, escríbenos a ${site.salesEmail} o llámanos al ${site.phone}.`,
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
          `Escríbenos a ${site.salesEmail} con tu número de pedido.`,
          "El producto debe estar sin uso, sin armar y con su embalaje, piezas y accesorios completos.",
          "Si ya fue despachado, el costo de devolverlo es tuyo, salvo que haya llegado con fallas o no corresponda a lo que compraste.",
        ],
      },
      "Los muebles fabricados según tus medidas, diseño o grabado son personalizados: no tienen retracto ni cambio, salvo que tengan una falla de fabricación (ver «Garantía legal») o que la entrega se atrase más de 15 días hábiles respecto del plazo acordado.",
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
      "Todos nuestros productos nuevos tienen la garantía legal de 6 meses desde que los recibes (arts. 20 y 21 de la Ley 19.496). Aplica cuando el producto:",
      {
        list: [
          "Tiene una falla de fabricación.",
          "Le faltan piezas o partes.",
          "No sirve para el uso al que está destinado.",
          "Ya fue reparado, pero la falla sigue o aparece una nueva.",
        ],
      },
      "En esos casos, tú eliges entre:",
      {
        list: [
          "La reparación gratuita.",
          "El cambio por otro igual.",
          "La devolución de lo pagado.",
        ],
      },
      "Para pedirla, completa «Solicitar ayuda o garantía» con tu número de pedido y fotos de la falla. Si hace falta, coordinamos una visita o el retiro del mueble sin costo para ti.",
      "La garantía no cubre:",
      {
        list: [
          "Muebles mal armados o armados sin seguir las instrucciones.",
          "Uso distinto al que corresponde al mueble, o en condiciones no adecuadas.",
          "Golpes, humedad o calor directo.",
          "Modificaciones o reparaciones hechas por terceros.",
          "El desgaste normal por el uso.",
        ],
      },
      "Antes de armar, ten a mano las herramientas que indican las instrucciones. Si tienes dudas, escríbenos y te asesoramos para que el mueble quede bien desde el principio.",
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
          `Para cancelar, escríbenos a ${site.salesEmail} con tu número de pedido antes de que salga a despacho o lo retires.`,
          "Si un mueble fabricado a medida ya comenzó a fabricarse, la cancelación queda sujeta a acuerdo.",
          "Si no podemos cumplir tu pedido (por ejemplo, por falta de material), te avisamos y te devolvemos el total.",
        ],
      },
      "Los reembolsos no son automáticos: los gestionamos uno a uno y te enviamos el detalle (monto, fecha y referencia).",
      {
        list: [
          "Devolvemos el total pagado, sin descontar comisiones.",
          "Lo hacemos en el mismo medio de pago. Si Flow no permite reversar el cargo (por ejemplo, en algunos pagos con débito), te transferimos a la cuenta bancaria que nos indiques.",
          "El plazo en que se refleja depende de tu banco o de Flow.",
        ],
      },
    ],
  },
  {
    id: "privacidad",
    title: "Privacidad y newsletter",
    icon: "user",
    summary: "Usamos tus datos solo para tu pedido y lo que autorices. Nunca los vendemos.",
    body: [
      `El responsable de tus datos es ${site.legalName}, RUT ${site.rut}, con domicilio en ${site.address}. Los tratamos según la Ley 19.628, modificada por la Ley 21.719 de protección de datos personales. Esta política aplica a tus visitas al sitio, tus compras, tus solicitudes de servicio o garantía y el newsletter.`,
      "Nuestro compromiso:",
      {
        list: [
          "Tratamos tus datos de forma confidencial y pedimos solo los necesarios.",
          "Nunca los vendemos ni los cedemos con fines publicitarios.",
          "Para comprar no necesitas crear una cuenta.",
        ],
      },
      "Qué datos pedimos y para qué:",
      {
        list: [
          "Nombre, RUT, correo, teléfono y dirección: para procesar tu pedido, coordinar el despacho, emitir el documento tributario y contactarte sobre él.",
          "Datos de tus solicitudes de servicio o garantía: para atenderlas.",
          "Tu correo para el newsletter: solo si lo autorizas aparte.",
        ],
      },
      "Ofertas y newsletter: solo te enviamos ofertas si marcas la casilla del newsletter, que nunca viene marcada. Comprar no te suscribe. Cada correo trae un enlace para darte de baja, y también puedes hacerlo en «Gestionar suscripción».",
      "Con quién los compartimos, solo lo necesario:",
      {
        list: [
          "Flow, para procesar tu pago.",
          "La empresa de transporte, si tu pedido va por una: nombre, dirección y teléfono para entregarlo.",
          "Nuestro proveedor de documentos tributarios, para emitir tu boleta o factura.",
          "Nuestro servicio de envío de correos, para mandarte los avisos de tu pedido.",
          "Las autoridades, cuando una ley o una orden judicial lo exija.",
        ],
      },
      "Fuera de esos casos, solo los compartimos si nos autorizas expresamente.",
      "Guardamos los datos de compra por el plazo que exige la ley tributaria y los de solicitudes mientras sean necesarios para atenderlas.",
      `Puedes pedir acceso, rectificación, supresión, oposición, portabilidad o bloqueo de tus datos escribiendo a ${site.email}. Si no quedas conforme con nuestra respuesta, puedes reclamar ante la Agencia de Protección de Datos Personales.`,
      "Seguridad y mensajes falsos:",
      {
        list: [
          "El sitio usa conexión cifrada (HTTPS) y no guardamos los datos de tu tarjeta: los ingresas en la página de Flow.",
          `Nunca te pediremos por correo, teléfono ni WhatsApp el número de tu tarjeta, sus claves ni códigos. Si recibes un mensaje así a nombre de ${site.name}, no respondas y avísanos a ${site.email}.`,
          "Para entrar, escribe totalkids.cl directamente en tu navegador en vez de seguir enlaces de correos o de otros sitios.",
        ],
      },
      "Niños y niñas: nuestros muebles son para ellos, pero las compras y los formularios los hace una persona adulta. No pedimos datos de niños. Si pides un grabado con el nombre de un niño o niña, lo usamos solo para fabricar el mueble.",
      "Cookies:",
      {
        list: [
          "Usamos una cookie para recordar tu carrito, que vence tras 30 días sin uso, y otra que protege los formularios. Ninguna guarda tu nombre, dirección ni datos bancarios.",
          "Para contar visitas, el navegador guarda en la pestaña una marca que es igual para todos, no te identifica y se borra al cerrarla.",
          "Usamos Google Analytics, a través de Google Tag Manager, para saber cuántas personas visitan la tienda y qué páginas ven. Solo se activa si lo aceptas en el aviso de cookies, y puedes cambiar tu respuesta cuando quieras con «Preferencias de cookies», al pie de cada página. Google guarda sus propias cookies para distinguir visitas, según su política de privacidad. No lo usamos en el seguimiento de pedidos ni con tus datos de compra.",
          "No usamos cookies de publicidad.",
          "El mapa de nuestro taller lo muestra Google Maps, que puede usar sus propias cookies según la política de privacidad de Google.",
          "Puedes bloquear las cookies en tu navegador, pero entonces el carrito y el pago no funcionarán.",
        ],
      },
      "Enlaces a otros sitios: al pagar en Flow o escribirnos por WhatsApp sales de nuestro sitio, y rigen las políticas de privacidad de esos servicios.",
    ],
  },
] as const satisfies readonly PolicySection[];

export type PolicyId = (typeof POLICY_SECTIONS)[number]["id"];
