import { randomUUID } from "node:crypto";

import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createPrismaClient, type PrismaClient } from "../src/lib/prisma.js";
import { buildPageViewsReport, recordPageView } from "../src/services/monitoring/page-views.js";
import { buildTestApp } from "./helpers.js";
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
        { day: "2020-01-01", views: 0 },
        { day: "2020-01-02", views: 3 },
        { day: "2020-01-03", views: 0 },
        { day: "2020-01-04", views: 3 },
        { day: "2020-01-05", views: 0 },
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
