import { z } from "zod";

import type { EmailEvent } from "../../generated/prisma/enums.js";

/**
 * Eventos de correo transaccional (SRS 4.4.3, RF-20) y los datos que necesita
 * cada plantilla. Los datos se guardan en `outbox_jobs.payload` en la misma
 * transacción que la operación de negocio, así que son una foto (snapshot) del
 * momento: nunca contraseñas, secretos, tokens ni datos de pago (RNF-05).
 */

export const EMAIL_EVENTS = [
  "order_received",
  "purchase_confirmed",
  "new_sale",
  "payment_rejected",
  "order_shipped",
  "order_delivered",
  "service_request",
  "password_recovery",
  "newsletter_unsubscribe",
  "payment_review_alert",
  "email_quota_alert",
  "order_document",
] as const satisfies readonly EmailEvent[];

/**
 * Correos críticos: siguen saliendo cuando el día entra en la reserva del límite
 * diario (EMAIL_DAILY_RESERVE). Los demás esperan al día siguiente. La alerta de
 * límite usa el último envío del día.
 */
export const CRITICAL_EMAIL_EVENTS = [
  "order_received",
  "purchase_confirmed",
  "payment_rejected",
  "password_recovery",
  "payment_review_alert",
  "order_shipped",
] as const satisfies readonly EmailEvent[];

/**
 * Prefijo de `event_key` de los correos de muestra (`email:preview --to`). Se
 * registran en email_log para que cuenten en el límite diario, sin trabajo en
 * outbox, y el panel los muestra como «Muestra».
 */
export const PREVIEW_KEY_PREFIX = "preview:";

/** Motivos de una alerta de revisión de pago (LN-15; RN-04, RN-05, A4). */
export const REVIEW_ALERT_REASONS = [
  "late_no_stock",
  "double_charge",
  "mismatch",
  "flow_unreachable",
] as const;
export type ReviewAlertReason = (typeof REVIEW_ALERT_REASONS)[number];

/** Prefijo del tipo de trabajo en outbox: "email.purchase_confirmed". */
export const EMAIL_JOB_PREFIX = "email.";

export function emailJobType(event: EmailEvent): string {
  return `${EMAIL_JOB_PREFIX}${event}`;
}

export function eventFromJobType(type: string): EmailEvent | null {
  if (!type.startsWith(EMAIL_JOB_PREFIX)) return null;
  const event = type.slice(EMAIL_JOB_PREFIX.length);
  return (EMAIL_EVENTS as readonly string[]).includes(event) ? (event as EmailEvent) : null;
}

/** Largo máximo de `event_key` (VARCHAR(160) en outbox_jobs y email_log). */
export const EVENT_KEY_MAX = 160;

/**
 * Clave única del evento: `<evento>:<id del hecho>[:<variante>]`. El mismo hecho
 * nunca se encola dos veces (4.4.3). Convenciones:
 *
 * - `order_received:<orderId>`, `purchase_confirmed:<orderId>`, `new_sale:<orderId>`
 * - `payment_rejected:<paymentId>` (un pedido puede tener varios intentos de pago)
 * - `order_shipped:<orderId>`, `order_delivered:<orderId>`
 * - `service_request:<serviceRequestId>:requester` y `…:admin`
 * - `password_recovery:<userId>:<uuid>` (cada solicitud es un hecho distinto)
 * - `newsletter_unsubscribe:<subscriberId>:<uuid>` (igual: cada pedido de baja)
 * - `payment_review_alert:<paymentId>:<motivo>` (una alerta por pago y motivo)
 * - `email_quota_alert:<día de Chile, AAAA-MM-DD>` (una alerta por día)
 * - `order_document:<orderId>:<uuid>` (cada envío o reenvío del PDF es un hecho distinto)
 */
export function emailEventKey(event: EmailEvent, ...parts: string[]): string {
  const key = [event, ...parts].join(":");
  if (key.length > EVENT_KEY_MAX) throw new Error("La clave del evento de correo es muy larga");
  return key;
}

// ── Datos por evento ──────────────────────────────────────────────────────────

const clp = z.number().int().min(0);
const text = (max: number) => z.string().trim().min(1).max(max);
const orderNumber = z.number().int().positive();

const orderLine = z.object({
  name: text(200),
  /** Variante elegida ("Roble natural, 90 cm"), si aplica. */
  variant: text(120).nullish(),
  quantity: z.number().int().positive(),
  unitPrice: clp,
  lineTotal: clp,
  /** Extras de la línea ("Armado en domicilio"). */
  extras: z.array(text(120)).max(20).default([]),
  /** Producto a pedido (UI-11): se fabrica después de pagar. */
  madeToOrder: z.boolean().default(false),
  /** Plazo de fabricación de la línea a pedido ("10 días hábiles"), si se conoce. */
  leadTime: text(60).nullish(),
});

const amounts = {
  subtotal: clp,
  discount: clp.default(0),
  /** null = despacho a coordinar (UI-13); 0 en retiro en taller. */
  shippingCost: clp.nullable(),
  total: clp,
};

const delivery = z.discriminatedUnion("method", [
  z.object({
    method: z.literal("shipping"),
    /** Dirección ya formateada ("Av. Siempre Viva 123, depto 4, Ñuñoa"). */
    address: text(300),
    /** Plazo informado ("5 a 7 días hábiles"), si se conoce. */
    leadTime: text(60).nullish(),
  }),
  z.object({
    method: z.literal("pickup"),
    /** Dirección y horario de retiro en el taller (settings.pickup_details). */
    pickupDetails: text(200),
    leadTime: text(60).nullish(),
  }),
]);

export const EMAIL_DATA_SCHEMAS = {
  /** Comprador: pedido pendiente de pago, con su vigencia. */
  order_received: z.object({
    orderNumber,
    buyerName: text(120),
    items: z.array(orderLine).min(1).max(100),
    ...amounts,
    /** Hasta cuándo se mantiene la reserva (ISO 8601). */
    paymentDueAt: z.iso.datetime({ offset: true }),
    /** Entrega elegida (LN-09). Opcional: los correos encolados antes no la traen. */
    delivery: delivery.optional(),
  }),
  /** Comprador: solo después de verificar el pago (RF-16). */
  purchase_confirmed: z.object({
    orderNumber,
    buyerName: text(120),
    items: z.array(orderLine).min(1).max(100),
    ...amounts,
    delivery,
    /** Documento tributario: Totalmuebles emite la boleta o factura con folio (UI-12). */
    taxDocument: z.enum(["boleta", "factura"]),
    /** Cómo contactar al taller (teléfono o WhatsApp), si se configuró. */
    contact: text(200).nullish(),
  }),
  /** Equipo: resumen mínimo, sin datos personales del comprador. */
  new_sale: z.object({
    orderNumber,
    total: clp,
    itemCount: z.number().int().positive(),
    deliveryMethod: z.enum(["shipping", "pickup"]),
    taxDocument: z.enum(["boleta", "factura"]),
  }),
  /** Comprador: pago rechazado o anulado; puede reintentar de forma segura. */
  payment_rejected: z.object({
    orderNumber,
    buyerName: text(120),
    outcome: z.enum(["rejected", "cancelled"]),
  }),
  /**
   * Comprador. Despacho a domicilio (`method` omitido o "shipping"):
   * transportista y número de seguimiento. Retiro en taller ("pickup", LN-13):
   * el pedido está listo para retirar, con la dirección y horario del taller.
   */
  order_shipped: z.discriminatedUnion("method", [
    z.object({
      method: z.literal("shipping").optional(),
      orderNumber,
      buyerName: text(120),
      carrier: text(80),
      trackingCode: text(80).nullish(),
    }),
    z.object({
      method: z.literal("pickup"),
      orderNumber,
      buyerName: text(120),
      pickupDetails: text(200),
    }),
  ]),
  /** Comprador: confirmación y cuidados del producto. */
  order_delivered: z.object({
    orderNumber,
    buyerName: text(120),
  }),
  /** Solicitante y equipo (un correo para cada uno, con su propia clave). */
  service_request: z.object({
    audience: z.enum(["requester", "admin"]),
    requestNumber: z.number().int().positive(),
    /** Nombre visible del servicio ("Armado", "Diseño a medida"). */
    service: text(80),
    name: text(120),
    /** Plazo de respuesta configurado ("2 días hábiles"). */
    responseTime: text(60),
  }),
  /**
   * Equipo del panel: solo el id. El worker emite el token de un solo uso al
   * enviar (`issuePasswordResetToken`), así el secreto nunca queda guardado.
   */
  password_recovery: z.object({
    userId: z.uuid(),
  }),
  /**
   * Suscriptor del newsletter: solo el id. Como en password_recovery, el worker
   * emite el token de baja al enviar (`issueUnsubscribeToken`).
   */
  newsletter_unsubscribe: z.object({
    subscriberId: z.uuid(),
  }),
  /** Equipo: pedido o pago en revisión. Sin datos del comprador ni de pago. */
  payment_review_alert: z.object({
    orderNumber,
    reason: z.enum(REVIEW_ALERT_REASONS),
    /** Número de intento del pago. */
    attempt: z.number().int().positive(),
    amount: clp,
  }),
  /** Equipo: se alcanzó el límite diario de envíos; lo pendiente sale al día siguiente. */
  email_quota_alert: z.object({
    /** Día de Chile (AAAA-MM-DD). */
    day: z.iso.date(),
    /** Envíos contados en el día al pausar. */
    sent: z.number().int().min(0),
    limit: z.number().int().positive(),
    reserve: z.number().int().min(0),
  }),
  /**
   * Comprador: boleta o factura en PDF, subida en el panel. El PDF no va en el
   * payload: el worker lo lee de `order_documents` al enviar y lo adjunta.
   */
  order_document: z.object({
    orderNumber,
    buyerName: text(120),
    taxDocument: z.enum(["boleta", "factura"]),
    /** Folio registrado en el panel, si ya se registró. */
    folio: text(20).nullish(),
    documentId: z.uuid(),
  }),
} satisfies Record<EmailEvent, z.ZodType>;

export type EmailDataSchemas = typeof EMAIL_DATA_SCHEMAS;
/** Datos que entrega quien encola (antes de aplicar valores por defecto). */
export type EmailDataInput<E extends EmailEvent> = z.input<EmailDataSchemas[E]>;
/** Datos ya validados que recibe la plantilla. */
export type EmailData<E extends EmailEvent> = z.output<EmailDataSchemas[E]>;

/**
 * Valida los datos de un evento. El error solo nombra los campos, nunca los
 * valores (pueden ser datos personales).
 */
export function parseEmailData<E extends EmailEvent>(event: E, data: unknown): EmailData<E> {
  const parsed = EMAIL_DATA_SCHEMAS[event].safeParse(data);
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((i) => i.path.join(".") || "(raíz)"))];
    throw new Error(`Datos inválidos para el correo ${event}: ${fields.join(", ")}`);
  }
  return parsed.data as EmailData<E>;
}
