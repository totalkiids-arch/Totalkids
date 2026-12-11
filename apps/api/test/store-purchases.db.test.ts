import { randomUUID } from "node:crypto";

import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createPrismaClient, type PrismaClient } from "../src/lib/prisma.js";
import { DEFAULT_PAUSED_MESSAGE } from "../src/services/admin-config/purchases.js";
import { CartClient, setSettings, shopFixture } from "./cart-helpers.js";
import { buildTestApp } from "./helpers.js";
import { inRollback, panelHeaders, panelSession } from "./panel-helpers.js";

// Pausar y reanudar las compras en línea desde el panel, contra totalkids_test.
// Todo lo que escribe corre en una transacción que se deshace.
const url = process.env.TEST_DATABASE_URL;
const api = (path: string) => `/api/v1${path}`;

const orderBody = (expectedTotal: number) => ({
  buyer: {
    name: "María González",
    rut: "12345678-5",
    email: "maria@correo.cl",
    phone: "+56 9 1234 5678",
  },
  delivery: { method: "retiro" },
  billing: { document: "boleta" },
  termsAccepted: true,
  expectedTotal,
});

describe.skipIf(!url)("/admin/store-purchases y /store-purchases (PostgreSQL real)", () => {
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

  function scenario(
    fn: (s: {
      db: PrismaClient;
      app: ReturnType<typeof buildTestApp>;
      put: (body: object) => request.Test;
    }) => Promise<void>,
  ) {
    return inRollback(prisma, async (db) => {
      const app = buildTestApp({ prisma: db });
      await fn({
        db,
        app,
        put: (body) =>
          request(app).put(api("/admin/store-purchases")).set(panelHeaders(admin)).send(body),
      });
    });
  }

  it("permisos: sin sesión 401, Operador 403, sin CSRF 403", async () => {
    const app = buildTestApp({ prisma });
    const path = api("/admin/store-purchases");
    expect((await request(app).get(path)).status).toBe(401);
    expect((await request(app).get(path).set(panelHeaders(operator))).status).toBe(403);
    const noCsrf = await request(app)
      .put(path)
      .set(panelHeaders(admin, false))
      .send({ enabled: false });
    expect(noCsrf.status).toBe(403);
  });

  it("valida el cuerpo", async () => {
    await scenario(async ({ put }) => {
      expect((await put({})).status).toBe(422);
      expect((await put({ enabled: "no" })).status).toBe(422);
      expect((await put({ enabled: false, message: "x".repeat(301) })).status).toBe(422);
      expect((await put({ enabled: false, extra: 1 })).status).toBe(422);
    });
  });

  it("pausa con aviso propio, la tienda lo lee sin sesión y queda auditado", async () => {
    await scenario(async ({ db, app, put }) => {
      const before = await request(app).get(api("/store-purchases"));
      expect(before.status).toBe(200);
      expect(before.body.enabled).toBe(true);

      const paused = await put({ enabled: false, message: "  Volvemos el 5 de enero.  " });
      expect(paused.status, JSON.stringify(paused.body)).toBe(200);
      expect(paused.body).toMatchObject({
        enabled: false,
        message: "Volvemos el 5 de enero.",
        defaultMessage: DEFAULT_PAUSED_MESSAGE,
      });

      const pub = await request(app).get(api("/store-purchases"));
      expect(pub.body).toEqual({ enabled: false, message: "Volvemos el 5 de enero." });

      const audit = await db.auditLog.findFirst({
        where: { action: "settings.purchases_changed" },
        orderBy: { createdAt: "desc" },
      });
      expect(audit?.details).toMatchObject({
        changes: { purchasesEnabled: { before: true, after: false } },
      });

      // Mensaje vacío: vuelve el aviso por defecto.
      const blank = await put({ enabled: false, message: "   " });
      expect(blank.body.message).toBeNull();
      const pubDefault = await request(app).get(api("/store-purchases"));
      expect(pubDefault.body.message).toBe(DEFAULT_PAUSED_MESSAGE);

      const resumed = await put({ enabled: true });
      expect(resumed.body.enabled).toBe(true);
      expect((await request(app).get(api("/store-purchases"))).body.enabled).toBe(true);
    });
  });

  it("pausadas: no se agrega al carrito ni se crea el pedido; reanudadas, sí", async () => {
    await scenario(async ({ db, app, put }) => {
      await setSettings(db, { pickupEnabled: true });
      const shop = await shopFixture(db);
      const buyer = new CartClient(app);

      // Un carrito armado antes de pausar.
      expect((await buyer.post("/cart/items", { sku: shop.skuA, quantity: 1 })).status).toBe(201);
      const quote = await buyer.get("/shipping/quote?method=retiro");
      const total = (quote.body as { totals: { total: number } }).totals.total;

      expect((await put({ enabled: false, message: "Pausa de prueba." })).status).toBe(200);

      const add = await buyer.post("/cart/items", { sku: shop.skuA, quantity: 1 });
      expect(add.status).toBe(409);
      expect(add.body).toMatchObject({
        code: "CONFLICT",
        message: "Pausa de prueba.",
        details: { reason: "purchases_paused" },
      });

      // El carrito se sigue pudiendo ver.
      expect((await buyer.get("/cart")).status).toBe(200);

      const order = await request(app)
        .post(api("/orders"))
        .set(buyer.headers())
        .set("Idempotency-Key", randomUUID())
        .send(orderBody(total));
      expect(order.status).toBe(409);
      expect(order.body.details).toEqual({ reason: "purchases_paused" });

      expect((await put({ enabled: true })).status).toBe(200);
      const created = await request(app)
        .post(api("/orders"))
        .set(buyer.headers())
        .set("Idempotency-Key", randomUUID())
        .send(orderBody(total));
      expect(created.status, JSON.stringify(created.body)).toBe(201);
    });
  });
});
