import { randomUUID } from "node:crypto";

import type { Prisma } from "../../generated/prisma/client.js";
import { AppError, errors } from "../../lib/errors.js";
import type { PrismaClient } from "../../lib/prisma.js";
import { Issues } from "../admin-catalog/common.js";
import { writeAudit, type Actor } from "../audit.js";
import { enqueueEmail } from "../email/enqueue.js";
import { emailEventKey } from "../email/events.js";
import { getAdminOrder, lockOrder, type AdminOrderDetail } from "./query.js";
import { invoiceAllowed, MESSAGES, orderRef } from "./rules.js";
import type { OrderRef } from "./schemas.js";

/**
 * PDF de la boleta o factura del pedido (LN-13, UI-12). Total Kids la emite
 * fuera de la tienda (SII o su sistema de facturación), la sube en el panel y
 * la tienda se la envía al comprador como adjunto. Uno por pedido: subir otro
 * lo reemplaza y se vuelve a enviar. Administrador y Operador.
 *
 * El archivo se valida por sus bytes (`%PDF-`), no por la extensión, y su
 * nombre lo arma la tienda ("boleta-TK-1048.pdf"): nada del cliente llega al
 * nombre del adjunto.
 */

/** Tope del PDF: una boleta o factura electrónica pesa decenas de KB. */
export const DOCUMENT_MAX_BYTES = 2 * 1024 * 1024;
export const DOCUMENT_TOO_LARGE = "El PDF no puede pesar más de 2 MB.";

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

export function isPdf(bytes: Uint8Array): boolean {
  return PDF_MAGIC.every((b, i) => bytes[i] === b);
}

function invalidFile(message: string): never {
  const issues = new Issues();
  issues.add("file", message);
  issues.throwIfAny();
  throw errors.validation(message);
}

/** Lee el campo `file` del multipart: 422 si falta o no es PDF, 413 si pesa de más. */
export async function readPdfFile(form: FormData): Promise<Uint8Array> {
  const entry = form.get("file");
  const bytes = entry instanceof File ? new Uint8Array(await entry.arrayBuffer()) : null;
  if (!bytes || bytes.length === 0) invalidFile("Elige el PDF de la boleta o factura.");
  if (bytes.length > DOCUMENT_MAX_BYTES) {
    throw new AppError(413, "PAYLOAD_TOO_LARGE", DOCUMENT_TOO_LARGE);
  }
  if (!isPdf(bytes)) invalidFile("El archivo debe ser un PDF.");
  return bytes;
}

type Tx = Prisma.TransactionClient;

interface DocumentOrder {
  id: string;
  number: number;
  buyerName: string;
  buyerEmail: string;
  taxDocument: "boleta" | "factura";
  invoiceEmail: string | null;
  invoiceFolio: string | null;
}

/** La factura va al correo de facturación si el comprador lo indicó. */
export function documentRecipient(
  order: Pick<DocumentOrder, "taxDocument" | "invoiceEmail" | "buyerEmail">,
): string {
  return order.taxDocument === "factura" && order.invoiceEmail
    ? order.invoiceEmail
    : order.buyerEmail;
}

async function lockPaidOrder(tx: Tx, ref: OrderRef): Promise<DocumentOrder> {
  const id = await lockOrder(tx, ref);
  const order = await tx.order.findUniqueOrThrow({
    where: { id },
    select: {
      id: true,
      number: true,
      status: true,
      paidAt: true,
      buyerName: true,
      buyerEmail: true,
      taxDocument: true,
      invoiceEmail: true,
      invoiceFolio: true,
    },
  });
  if (!invoiceAllowed(order) || !order.paidAt) {
    throw errors.conflict(MESSAGES.invoiceUnpaid, { field: "file" });
  }
  return order;
}

async function enqueueDocument(tx: Tx, order: DocumentOrder, documentId: string) {
  const recipient = documentRecipient(order);
  await enqueueEmail(tx, {
    event: "order_document",
    recipient,
    eventKey: emailEventKey("order_document", order.id, randomUUID()),
    orderId: order.id,
    data: {
      orderNumber: order.number,
      buyerName: order.buyerName,
      taxDocument: order.taxDocument,
      folio: order.invoiceFolio,
      documentId,
    },
  });
  return recipient;
}

/** Guarda (o reemplaza) el PDF y encola su envío al comprador, todo junto. */
export async function uploadOrderDocument(
  prisma: Pick<PrismaClient, "$transaction" | "order" | "auditLog">,
  ref: OrderRef,
  bytes: Uint8Array,
  actor: Actor,
  requestId?: string,
  now = new Date(),
): Promise<AdminOrderDetail> {
  const orderId = await prisma.$transaction(async (tx) => {
    const order = await lockPaidOrder(tx, ref);
    const replaced = await tx.orderDocument.deleteMany({ where: { orderId: order.id } });
    const fileName = `${order.taxDocument}-${orderRef(order.number)}.pdf`;
    const doc = await tx.orderDocument.create({
      data: {
        orderId: order.id,
        fileName,
        content: Buffer.from(bytes),
        sizeBytes: bytes.length,
        uploadedAt: now,
        uploadedByLabel: actor.actorLabel,
      },
      select: { id: true },
    });
    const recipient = await enqueueDocument(tx, order, doc.id);
    await writeAudit(
      tx,
      actor,
      {
        action: replaced.count > 0 ? "order.document_replaced" : "order.document_uploaded",
        resourceType: "order",
        resourceId: order.id,
        details: { number: order.number, fileName, sizeBytes: bytes.length, sentTo: recipient },
      },
      requestId,
    );
    return order.id;
  });
  return getAdminOrder(prisma, { id: orderId });
}

/** Vuelve a enviar el PDF vigente al comprador. 409 si no hay PDF subido. */
export async function resendOrderDocument(
  prisma: Pick<PrismaClient, "$transaction" | "order" | "auditLog">,
  ref: OrderRef,
  actor: Actor,
  requestId?: string,
): Promise<AdminOrderDetail> {
  const orderId = await prisma.$transaction(async (tx) => {
    const order = await lockPaidOrder(tx, ref);
    const doc = await tx.orderDocument.findUnique({
      where: { orderId: order.id },
      select: { id: true },
    });
    if (!doc)
      throw errors.conflict("Primero sube el PDF de la boleta o factura.", { field: "file" });
    const recipient = await enqueueDocument(tx, order, doc.id);
    await writeAudit(
      tx,
      actor,
      {
        action: "order.document_sent",
        resourceType: "order",
        resourceId: order.id,
        details: { number: order.number, sentTo: recipient },
      },
      requestId,
    );
    return order.id;
  });
  return getAdminOrder(prisma, { id: orderId });
}

/** PDF para descargar desde el panel; 404 si el pedido o el PDF no existen. */
export async function readOrderDocument(
  prisma: Pick<PrismaClient, "orderDocument">,
  ref: OrderRef,
): Promise<{ fileName: string; content: Uint8Array }> {
  const doc = await prisma.orderDocument.findFirst({
    where: { order: "id" in ref ? { id: ref.id } : { number: ref.number } },
    select: { fileName: true, content: true },
  });
  if (!doc) throw errors.notFound("El pedido no tiene boleta ni factura subida");
  return doc;
}
