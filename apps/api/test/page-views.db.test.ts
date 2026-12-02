import { randomUUID } from "node:crypto";

import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createPrismaClient, type PrismaClient } from "../src/lib/prisma.js";
import { buildSalesReport } from "../src/services/admin-reports/sales.js";
import {
  buildPageViewsReport,
  buildTopProducts,
  recordPageView,
} from "../src/services/monitoring/page-views.js";
import { buildTestApp, csrfHeaders } from "./helpers.js";
import { createOrder, createVariant } from "./order-fixtures.js";
import { inRollback, panelHeaders, panelSession } from "./panel-helpers.js";

// Monitoreo contra totalkids_test. Los conteos van en enero de 2020 y dentro de
// una transacción que se deshace, así no se cruzan con otras pruebas.
const url = process.env.TEST_DATABASE_URL;

const at = (day: string) => new Date(`${day}T15:00:00Z`);

describe.skipIf(!url)("vistas diarias (PostgreSQL real)", () => {
  const prisma = createPrismaClient(url ?? "");
  let admin = "";
  let operator = "";

  beforeAll(async () => {
    admin = (await panelSession(prisma, "admin")).token;
    operator = (await panelSession(prisma, "operator")).token;
  });
  afterAll(() => prisma.$disconnect());

  const run = (fn: (db: PrismaClient) => Promise<void>) => inRollback(prisma, fn);

  it("suma por día de Chile y página, con un producto que no existe contado aparte", async () => {
    await run(async (db) => {
      const tag = randomUUID().slice(0, 8);
      const category = await db.category.create({
        data: { slug: `vistas-${tag}`, name: `Vistas ${tag}`, active: false },
      });
      await db.product.create({
        data: { categoryId: category.id, name: "Cuna", slug: `cuna-${tag}` },
      });
      await recordPageView(db, "/", at("2020-01-02"));
      await recordPageView(db, "/", at("2020-01-02"));
      await recordPageView(db, `/producto/cuna-${tag}`, at("2020-01-02"));
      await recordPageView(db, "/producto/no-existe-nunca", at("2020-01-04"));
      await recordPageView(db, "/seguimiento/TK-1", at("2020-01-04"));
      expect(await recordPageView(db, "/admin", at("2020-01-04"))).toBe(false);
      // 02:30 UTC del día 5 todavía es el 4 en Chile (verano, UTC−3).
      await recordPageView(db, "/catalogo", new Date("2020-01-05T02:30:00Z"));

      const report = await buildPageViewsReport(
        db,
        { from: "2020-01-01", to: "2020-01-05" },
        at("2020-01-04"),
      );
      expect(report.days).toEqual([
        { day: "2020-01-01", views: 0, visits: 0 },
        { day: "2020-01-02", views: 3, visits: 0 },
        { day: "2020-01-03", views: 0, visits: 0 },
        { day: "2020-01-04", views: 3, visits: 0 },
        { day: "2020-01-05", views: 0, visits: 0 },
      ]);
      expect(report).toMatchObject({
        total: 6,
        dailyAverage: 1.2,
        todayViews: 3,
        bestDay: { day: "2020-01-02", views: 3 },
      });
      expect(report.topPages[0]).toEqual({ path: "/", views: 2 });
      expect(report.topPages.map((p) => p.path)).toEqual(
        expect.arrayContaining([`/producto/cuna-${tag}`, "/producto", "/seguimiento", "/catalogo"]),
      );
    });
  });

  it("visitas: solo suman las páginas marcadas como primera de la pestaña", async () => {
    await run(async (db) => {
      // Dos pestañas: una entra por la portada y sigue al catálogo; otra entra al catálogo.
      await recordPageView(db, "/", at("2020-01-08"), true);
      await recordPageView(db, "/catalogo", at("2020-01-08"));
      await recordPageView(db, "/catalogo", at("2020-01-08"), true);
      await recordPageView(db, "/", at("2020-01-09"), true);
      // Una ruta que no se cuenta tampoco suma visita.
      expect(await recordPageView(db, "/admin", at("2020-01-09"), true)).toBe(false);

      const report = await buildPageViewsReport(
        db,
        { from: "2020-01-08", to: "2020-01-09" },
        at("2020-01-09"),
      );
      expect(report.days).toEqual([
        { day: "2020-01-08", views: 3, visits: 2 },
        { day: "2020-01-09", views: 1, visits: 1 },
      ]);
      expect(report).toMatchObject({ total: 4, totalVisits: 3, todayViews: 1, todayVisits: 1 });
      const rows = await db.pageViewDay.findMany({
        where: { day: new Date("2020-01-08T00:00:00Z") },
        orderBy: { path: "asc" },
        select: { path: true, views: true, visits: true },
      });
      expect(rows).toEqual([
        { path: "/", views: 1, visits: 1 },
        { path: "/catalogo", views: 2, visits: 1 },
      ]);
    });
  });

  it("categorías: el listado por su slug y, aparte, los productos de su categoría principal", async () => {
    await run(async (db) => {
      const tag = randomUUID().slice(0, 8);
      const mesas = await db.category.create({
        data: { slug: `mesas-${tag}`, name: `Mesas ${tag}`, active: false },
      });
      const sillas = await db.category.create({
        data: { slug: `sillas-${tag}`, name: `Sillas ${tag}`, active: false },
      });
      const mesa = await db.product.create({
        data: { categoryId: mesas.id, name: "Mesa", slug: `mesa-${tag}` },
      });
      // La mesa también está en Sillas como categoría adicional: no suma ahí.
      await db.productCategory.create({ data: { productId: mesa.id, categoryId: sillas.id } });
      const day = at("2020-01-12");
      await recordPageView(db, `/catalogo?categoria=mesas-${tag}&q=roja`, day);
      await recordPageView(db, `/catalogo?categoria=mesas-${tag}`, day);
      await recordPageView(db, `/catalogo?categoria=sillas-${tag}`, day);
      await recordPageView(db, `/producto/mesa-${tag}`, day);
      await recordPageView(db, `/producto/mesa-${tag}`, day);
      await recordPageView(db, `/producto/mesa-${tag}`, day);
      // Una categoría que no existe cuenta como el catálogo, sin filas inventadas.
      await recordPageView(db, "/catalogo?categoria=no-existe-nunca", day);

      const report = await buildPageViewsReport(db, { from: "2020-01-12", to: "2020-01-12" }, day);
      expect(report.topCategories).toEqual([
        { slug: `mesas-${tag}`, name: `Mesas ${tag}`, listViews: 2, productViews: 3 },
        { slug: `sillas-${tag}`, name: `Sillas ${tag}`, listViews: 1, productViews: 0 },
      ]);
      const paths = report.topPages.map((p) => p.path);
      expect(paths).toContain("/catalogo");
      expect(paths).not.toContain("/categoria/no-existe-nunca");
      // Productos y categorías con su nombre actual; el resto, sin nombre.
      const page = (path: string) => report.topPages.find((p) => p.path === path);
      expect(page(`/producto/mesa-${tag}`)).toEqual({
        path: `/producto/mesa-${tag}`,
        views: 3,
        name: "Mesa",
      });
      expect(page(`/categoria/sillas-${tag}`)?.name).toBe(`Sillas ${tag}`);
      expect(page("/catalogo")).toEqual({ path: "/catalogo", views: 1 });

      // Un producto renombrado se muestra con su nombre nuevo; uno borrado, sin nombre.
      await db.product.update({ where: { id: mesa.id }, data: { name: "Mesa circular" } });
      const renamed = await buildPageViewsReport(db, { from: "2020-01-12", to: "2020-01-12" }, day);
      expect(renamed.topPages.find((p) => p.path === `/producto/mesa-${tag}`)?.name).toBe(
        "Mesa circular",
      );
      await db.productCategory.deleteMany({ where: { productId: mesa.id } });
      await db.product.delete({ where: { id: mesa.id } });
      const deleted = await buildPageViewsReport(db, { from: "2020-01-12", to: "2020-01-12" }, day);
      expect(deleted.topPages.find((p) => p.path === `/producto/mesa-${tag}`)).toEqual({
        path: `/producto/mesa-${tag}`,
        views: 3,
      });
    });
  });

  it("más comprados: las primeras filas de «ventas por producto» de Reportes", async () => {
    await run(async (db) => {
      const variant = await createVariant(db, 20);
      // Pagado en el período: cuenta. Uno con reembolso procesado también (va aparte, como en Reportes).
      const paid = await createOrder(db, {
        status: "confirmed",
        payments: ["paid"],
        lines: [{ variantId: variant.id, quantity: 2 }],
        createdAt: new Date("2020-04-04T12:00:00Z"),
        paidAt: new Date("2020-04-05T12:00:00Z"),
      });
      const payment = await db.payment.findFirstOrThrow({ where: { orderId: paid.id } });
      await db.refundRecord.create({
        data: {
          orderId: paid.id,
          paymentId: payment.id,
          amount: 5_000,
          refundDate: new Date("2020-04-10T00:00:00Z"),
          reference: `TRF-${randomUUID().slice(0, 6)}`,
          status: "processed",
          registeredByLabel: "Administrador",
          resolvedAt: new Date("2020-04-10T12:00:00Z"),
          resolvedByLabel: "Administrador",
        },
      });
      // Pendiente y en revisión: no son ventas.
      await createOrder(db, {
        status: "pending_payment",
        payments: ["pending"],
        lines: [{ variantId: variant.id, quantity: 5 }],
        createdAt: new Date("2020-04-06T12:00:00Z"),
      });
      await createOrder(db, {
        status: "in_review",
        payments: ["in_review"],
        lines: [{ variantId: variant.id, quantity: 7 }],
        createdAt: new Date("2020-04-07T12:00:00Z"),
      });

      const period = { from: "2020-04-01", to: "2020-04-30" };
      const top = await buildTopProducts(db, period);
      // Solo el pagado: 2 unidades de 10.000, sin descontar el reembolso (va en Reportes).
      expect(top.products).toEqual([
        { name: "Cama nido", sku: expect.any(String) as string, units: 2, amount: 20_000 },
      ]);
      // Mismas cifras que Reportes, en el mismo orden.
      const sales = await buildSalesReport(db, period);
      expect(top.products).toEqual(sales.byProduct.slice(0, 10));
      expect(top).toMatchObject(period);
    });
  });

  it("POST /page-views con visit suma una visita", async () => {
    await run(async (db) => {
      const app = buildTestApp({ prisma: db });
      const res = await request(app)
        .post("/api/v1/page-views")
        .set(csrfHeaders())
        .send({ path: "/servicios", visit: true });
      expect(res.status).toBe(204);
      const today = await buildPageViewsReport(db, { from: "2020-01-01", to: "2020-01-01" });
      expect(today.todayVisits).toBeGreaterThanOrEqual(1);
    });
  });

  it("solo el Administrador ve los más comprados; un período inválido responde 422", async () => {
    await run(async (db) => {
      const app = buildTestApp({ prisma: db });
      const get = (query: string, token: string) =>
        request(app).get(`/api/v1/admin/monitoring/top-products${query}`).set(panelHeaders(token));
      const ok = await get("?from=2020-01-01&to=2020-01-07", admin);
      expect(ok.status, JSON.stringify(ok.body)).toBe(200);
      expect(ok.body).toMatchObject({ from: "2020-01-01", to: "2020-01-07" });
      expect(Array.isArray(ok.body.products)).toBe(true);
      expect((await get("", operator)).status).toBe(403);
      expect((await request(app).get("/api/v1/admin/monitoring/top-products")).status).toBe(401);
      expect((await get("?from=2020-02-01&to=2020-01-01", admin)).status).toBe(422);
    });
  });

  it("solo el Administrador la ve; un período inválido responde 422", async () => {
    await run(async (db) => {
      const app = buildTestApp({ prisma: db });
      const get = (query: string, token: string) =>
        request(app).get(`/api/v1/admin/monitoring/page-views${query}`).set(panelHeaders(token));
      const ok = await get("?from=2020-01-01&to=2020-01-07", admin);
      expect(ok.status, JSON.stringify(ok.body)).toBe(200);
      expect(ok.body.days).toHaveLength(7);
      expect((await get("", admin)).body.days).toHaveLength(30);
      expect((await get("", operator)).status).toBe(403);
      expect((await get("?from=2020-02-01&to=2020-01-01", admin)).status).toBe(422);
      expect((await get("?from=2019-01-01&to=2020-06-01", admin)).status).toBe(422);
    });
  });
});
