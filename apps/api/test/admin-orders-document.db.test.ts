import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createPrismaClient, type PrismaClient } from "../src/lib/prisma.js";
import { buildTestApp } from "./helpers.js";
import { createOrder } from "./order-fixtures.js";
import { inRollback, panelHeaders, panelSession } from "./panel-helpers.js";

// PDF de la boleta o factura del pedido: subir, reenviar y descargar, contra
// totalkids_test en transacciones que se deshacen. Se omite sin TEST_DATABASE_URL.
const url = process.env.TEST_DATABASE_URL;

type App = ReturnType<typeof buildTestApp>;

const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");

describe.skipIf(!url)("PDF de la boleta o factura del pedido (PostgreSQL real)", () => {
  const prisma = createPrismaClient(url ?? "");
  let admin = "";
  let operator = "";

  beforeAll(async () => {
    admin = (await panelSession(prisma, "admin")).token;
    operator = (await panelSession(prisma, "operator")).token;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  const run = (fn: (db: PrismaClient, app: App) => Promise<void>) =>
    inRollback(prisma, (db) => fn(db, buildTestApp({ prisma: db })));

  const upload = (app: App, id: string, file: Buffer, token = admin) =>
    request(app)
      .post(`/api/v1/admin/orders/${id}/document`)
      .set(panelHeaders(token))
      .attach("file", file, { filename: "cualquier-nombre.pdf", contentType: "application/pdf" });

  const documentEmails = (db: PrismaClient, orderId: string) =>
    db.emailLog.findMany({
      where: { orderId, event: "order_document" },
      orderBy: { createdAt: "asc" },
    });

  it("el Operador sube la boleta: 201, se guarda y se encola el correo al comprador", async () => {
    await run(async (db, app) => {
      const order = await createOrder(db, { status: "preparing", payments: ["paid"] });
      const res = await upload(app, `TK-${String(order.number)}`, PDF, operator);
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      expect(res.body).toMatchObject({
        billing: {
          file: {
            fileName: `boleta-TK-${String(order.number)}.pdf`,
            sizeBytes: PDF.length,
            uploadedBy: "Operador",
            lastSent: { recipient: order.buyerEmail, status: "pending" },
          },
        },
      });

      const emails = await documentEmails(db, order.id);
      expect(emails).toHaveLength(1);
      expect(emails[0]?.recipient).toBe(order.buyerEmail);
      const audit = await db.auditLog.findFirst({
        where: { resourceId: order.id, action: "order.document_uploaded" },
      });
      expect(audit).toBeTruthy();
    });
  });

  it("la factura va al correo de facturación; subir otra la reemplaza", async () => {
    await run(async (db, app) => {
      const order = await createOrder(db, {
        status: "confirmed",
        payments: ["paid"],
        document: "factura",
      });
      expect((await upload(app, order.id, PDF)).status).toBe(201);
      const second = Buffer.concat([PDF, Buffer.from("% otra versión\n")]);
      const res = await upload(app, order.id, second);
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      expect(res.body).toMatchObject({
        billing: { file: { fileName: `factura-TK-${String(order.number)}.pdf` } },
      });

      expect(await db.orderDocument.count({ where: { orderId: order.id } })).toBe(1);
      const emails = await documentEmails(db, order.id);
      expect(emails.map((e) => e.recipient)).toEqual([
        "facturas@losrobles.cl",
        "facturas@losrobles.cl",
      ]);
      const replaced = await db.auditLog.findFirst({
        where: { resourceId: order.id, action: "order.document_replaced" },
      });
      expect(replaced).toBeTruthy();
    });
  });

  it("rechaza lo que no es PDF (422) y un pedido sin pago confirmado (409)", async () => {
    await run(async (db, app) => {
      const paid = await createOrder(db, { status: "confirmed", payments: ["paid"] });
      const notPdf = await upload(app, paid.id, Buffer.from("hola, no soy un pdf"));
      expect(notPdf.status, JSON.stringify(notPdf.body)).toBe(422);

      const unpaid = await createOrder(db, { status: "pending_payment", payments: ["pending"] });
      const res = await upload(app, unpaid.id, PDF);
      expect(res.status, JSON.stringify(res.body)).toBe(409);
      expect(res.body).toMatchObject({ details: { field: "file" } });
      expect(await db.orderDocument.count({ where: { orderId: unpaid.id } })).toBe(0);
    });
  });

  it("reenvía el PDF vigente y lo descarga; sin PDF, 409 y 404", async () => {
    await run(async (db, app) => {
      const order = await createOrder(db, { status: "delivered", payments: ["paid"] });
      const path = `/api/v1/admin/orders/${order.id}/document`;

      const none = await request(app).post(`${path}/send`).set(panelHeaders(admin));
      expect(none.status).toBe(409);
      expect((await request(app).get(path).set(panelHeaders(admin))).status).toBe(404);

      expect((await upload(app, order.id, PDF)).status).toBe(201);
      const resend = await request(app).post(`${path}/send`).set(panelHeaders(operator));
      expect(resend.status, JSON.stringify(resend.body)).toBe(200);
      expect(await documentEmails(db, order.id)).toHaveLength(2);

      const download = await request(app)
        .get(path)
        .set(panelHeaders(operator))
        .buffer(true)
        .parse((res, done) => {
          const chunks: Buffer[] = [];
          res.on("data", (c: Buffer) => chunks.push(c));
          res.on("end", () => done(null, Buffer.concat(chunks)));
        });
      expect(download.status).toBe(200);
      expect(download.headers["content-type"]).toContain("application/pdf");
      expect(download.headers["content-disposition"]).toContain(
        `boleta-TK-${String(order.number)}.pdf`,
      );
      expect(Buffer.compare(download.body as Buffer, PDF)).toBe(0);
    });
  });

  it("sin sesión responde 401", async () => {
    await run(async (db, app) => {
      const order = await createOrder(db, { status: "confirmed", payments: ["paid"] });
      const res = await request(app).get(`/api/v1/admin/orders/${order.id}/document`);
      expect(res.status).toBe(401);
    });
  });
});
