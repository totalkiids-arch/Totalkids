import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createPrismaClient, type PrismaClient } from "../src/lib/prisma.js";
import { importSnapshot, parseSnapshot } from "../src/services/external-catalog/snapshot.js";
import { recordSyncFailure, syncSource } from "../src/services/external-catalog/sync.js";
import { buildTestApp } from "./helpers.js";
import { inRollback, panelHeaders, panelSession } from "./panel-helpers.js";

// Catálogo externo JUNJI contra totalkids_test, en transacciones que se deshacen.
const url = process.env.TEST_DATABASE_URL;

const day = (n: number) => new Date(Date.UTC(2026, 11, n, 4));
const scraped = (id: string, price: number | null, extra: Record<string, unknown> = {}) => ({
  externalId: id,
  url: `https://www.clicinnova.cl/${id}`,
  name: `Mueble ${id} JUNJI`,
  price,
  ...extra,
});

describe.skipIf(!url)("catálogo externo JUNJI (PostgreSQL real)", () => {
  const prisma = createPrismaClient(url ?? "");
  let admin = "";
  let operator = "";

  beforeAll(async () => {
    admin = (await panelSession(prisma, "admin")).token;
    operator = (await panelSession(prisma, "operator")).token;
  });
  afterAll(() => prisma.$disconnect());

  const run = (fn: (db: PrismaClient) => Promise<void>) => inRollback(prisma, fn);
  const sync = (db: PrismaClient, items: unknown[], n: number) =>
    syncSource(db, "clic_innova", items, { startedAt: day(n), now: day(n) });
  const byId = async (db: PrismaClient, id: string) =>
    db.externalProduct.findUniqueOrThrow({
      where: { source_externalId: { source: "clic_innova", externalId: id } },
      include: { priceHistory: { orderBy: { observedAt: "asc" } } },
    });

  it("detecta nuevos, cambios de precio y retirados, sin tocar lo descartado", async () => {
    await run(async (db) => {
      expect(
        await sync(db, [scraped("a", 10000), scraped("b", 20000), scraped("c", null)], 1),
      ).toMatchObject({ found: 3, created: 3, updated: 0, gone: 0 });
      await db.externalProduct.update({
        where: { source_externalId: { source: "clic_innova", externalId: "c" } },
        data: { status: "discarded" },
      });

      // Día 2: a baja de precio, b desaparece, c sigue descartado.
      expect(await sync(db, [scraped("a", 8000), scraped("c", null)], 2)).toMatchObject({
        created: 0,
        updated: 2,
        gone: 1,
      });
      const a = await byId(db, "a");
      expect(a).toMatchObject({ price: 8000, previousPrice: 10000, status: "new" });
      expect(a.priceHistory.map((h) => h.price)).toEqual([10000, 8000]);
      expect((await byId(db, "b")).status).toBe("gone");
      expect((await byId(db, "c")).status).toBe("discarded");

      // Día 3: b vuelve y queda nuevo otra vez.
      await sync(db, [scraped("a", 8000), scraped("b", 20000), scraped("c", null)], 3);
      expect((await byId(db, "b")).status).toBe("new");
      expect((await byId(db, "a")).priceHistory).toHaveLength(2);
    });
  });

  it("un sitio que de pronto no trae nada no marca todo como retirado", async () => {
    await run(async (db) => {
      await sync(db, [scraped("a", 10000)], 1);
      expect(await sync(db, [], 2)).toMatchObject({ found: 0, gone: 0 });
      expect((await byId(db, "a")).status).toBe("new");
      const last = await db.externalSyncRun.findFirstOrThrow({
        where: { source: "clic_innova" },
        orderBy: { finishedAt: "desc" },
      });
      expect(last.status).toBe("error");
    });
  });

  it("panel: lista con resumen por sitio, detalle y revisión con auditoría; solo Administrador", async () => {
    await run(async (db) => {
      await sync(db, [scraped("a", 10000), scraped("b", 20000)], 1);
      await sync(db, [scraped("a", 9000), scraped("b", 20000)], 2);
      await recordSyncFailure(db, "mobiland", "blocked", "robots.txt no permite /productos", {
        startedAt: day(2),
      });
      const app = buildTestApp({ prisma: db });
      const api = (path: string) => `/api/v1/admin/external-products${path}`;

      const list = await request(app).get(api("?source=clic_innova")).set(panelHeaders(admin));
      expect(list.status, JSON.stringify(list.body)).toBe(200);
      expect(list.body.counts).toMatchObject({ new: 2 });
      const a = (list.body.items as { name: string; priceDropped: boolean; id: string }[]).find(
        (i) => i.name === "Mueble a JUNJI",
      );
      expect(a?.priceDropped).toBe(true);
      const sources = list.body.sources as { source: string; lastRun: { status: string } | null }[];
      expect(sources.find((s) => s.source === "mobiland")?.lastRun?.status).toBe("blocked");
      expect(sources.find((s) => s.source === "clic_innova")?.lastRun?.status).toBe("ok");

      const detail = await request(app)
        .get(api(`/${a?.id ?? ""}`))
        .set(panelHeaders(admin));
      expect(detail.body.priceHistory.map((h: { price: number }) => h.price)).toEqual([
        9000, 10000,
      ]);

      const patch = (status: string, token = admin) =>
        request(app)
          .patch(api(`/${a?.id ?? ""}`))
          .set(panelHeaders(token))
          .send({ status });
      expect((await patch("discarded")).body.status).toBe("discarded");
      expect((await patch("discarded")).status).toBe(409);
      expect((await patch("imported")).status).toBe(422);
      expect((await patch("reviewed", operator)).status).toBe(403);
      expect((await request(app).get(api("")).set(panelHeaders(operator))).status).toBe(403);
      const audit = await db.auditLog.findFirst({
        where: { action: "external_product.status_changed", resourceId: a?.id ?? "" },
      });
      expect(audit).not.toBeNull();
    });
  });
});

describe.skipIf(!url)("carga del catálogo entregado como archivo (PostgreSQL real)", () => {
  const prisma = createPrismaClient(url ?? "");
  afterAll(() => prisma.$disconnect());

  it("carga los muebles con la fecha de la revisión, registra el sitio bloqueado y no duplica", async () => {
    await inRollback(prisma, async (db) => {
      const snapshot = parseSnapshot({
        version: 1,
        scrapedAt: "2026-12-05T18:00:00.000Z",
        sources: {
          clic_innova: {
            status: "ok",
            scrapedAt: "2026-12-05T18:00:00.000Z",
            products: [
              {
                externalId: "x",
                url: "https://www.clicinnova.cl/x",
                name: "Mesa x JUNJI",
                price: 1000,
              },
            ],
          },
          mobiland: {
            status: "blocked",
            scrapedAt: "2026-12-05T18:00:00.000Z",
            error: "pide verificación anti-bots",
          },
        },
      });
      expect(await importSnapshot(db, snapshot)).toMatchObject({
        clic_innova: { created: 1 },
        mobiland: { status: "blocked" },
      });
      await importSnapshot(db, snapshot);
      const products = await db.externalProduct.findMany({ where: { externalId: "x" } });
      expect(products).toHaveLength(1);
      expect(products[0]?.firstSeenAt.toISOString()).toBe("2026-12-05T18:00:00.000Z");
      const blocked = await db.externalSyncRun.findFirstOrThrow({
        where: { source: "mobiland" },
        orderBy: { finishedAt: "desc" },
      });
      expect(blocked.status).toBe("blocked");
    });
  });
});

describe.skipIf(!url)("pasar un mueble externo a tu catálogo (PostgreSQL real)", () => {
  const prisma = createPrismaClient(url ?? "");
  let admin = "";
  beforeAll(async () => {
    admin = (await panelSession(prisma, "admin")).token;
  });
  afterAll(() => prisma.$disconnect());

  it("crea un borrador en Línea JUNJI sin fotos ni texto ajenos, una sola vez", async () => {
    await inRollback(prisma, async (db) => {
      await db.category.upsert({
        where: { slug: "junji" },
        create: { slug: "junji", name: "Línea JUNJI" },
        update: { active: true },
      });
      await syncSource(
        db,
        "clic_innova",
        [
          {
            externalId: "mesa-borrador",
            url: "https://www.clicinnova.cl/mesa-borrador",
            name: "Mesa borrador JUNJI",
            price: 45000,
            dimensions: "Alto 46 cm",
            imageUrl: "https://cdnx.jumpseller.com/foto.png",
          },
        ],
        { startedAt: new Date() },
      );
      const external = await db.externalProduct.findFirstOrThrow({
        where: { externalId: "mesa-borrador" },
      });
      const app = buildTestApp({ prisma: db });
      const post = () =>
        request(app)
          .post(`/api/v1/admin/external-products/${external.id}/draft`)
          .set(panelHeaders(admin))
          .send();

      const res = await post();
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      const product = await db.product.findUniqueOrThrow({
        where: { id: res.body.productId as string },
        include: { variants: true, images: true, category: true },
      });
      expect(product).toMatchObject({
        name: "Mesa borrador JUNJI",
        status: "draft",
        dimensions: "Alto 46 cm",
        category: { slug: "junji" },
      });
      expect(product.images).toHaveLength(0);
      expect(product.description).not.toContain("clicinnova");
      expect(product.variants[0]).toMatchObject({ price: 45000, stockPhysical: 0 });
      expect(product.variants[0]?.sku).toMatch(/^EXT-CI-[0-9A-F]{6}$/);
      expect(res.body.externalProduct).toMatchObject({
        status: "imported",
        importedProductId: product.id,
      });

      expect((await post()).status).toBe(409);
      expect(await db.product.count({ where: { name: "Mesa borrador JUNJI" } })).toBe(1);
    });
  });

  it("sitio de hogar: guarda descripción, fotos y detalles, y el borrador va a Montessori y Pikler sin copiarlos", async () => {
    await inRollback(prisma, async (db) => {
      await db.category.upsert({
        where: { slug: "montessori-pikler" },
        create: { slug: "montessori-pikler", name: "Montessori y Pikler" },
        update: { active: true },
      });
      await syncSource(
        db,
        "monchy",
        [
          {
            externalId: "torre-1",
            url: "https://monchy.cl/producto/torre/",
            name: "Torre de aprendizaje",
            price: 89990,
            description: "Primer párrafo.\n\nSegundo párrafo.",
            images: ["https://monchy.cl/1.jpg", "https://monchy.cl/2.jpg"],
            details: [
              { label: "Edad", value: "1-3 años" },
              { label: "Color", value: "Blanco, Natural" },
            ],
          },
        ],
        { startedAt: new Date() },
      );
      const external = await db.externalProduct.findFirstOrThrow({
        where: { externalId: "torre-1" },
      });
      const app = buildTestApp({ prisma: db });
      const detail = await request(app)
        .get(`/api/v1/admin/external-products/${external.id}`)
        .set(panelHeaders(admin));
      expect(detail.body).toMatchObject({
        sourceLabel: "Monchy",
        imageUrl: "https://monchy.cl/1.jpg",
        imageUrls: ["https://monchy.cl/1.jpg", "https://monchy.cl/2.jpg"],
        description: "Primer párrafo.\n\nSegundo párrafo.",
        details: [
          { label: "Edad", value: "1-3 años" },
          { label: "Color", value: "Blanco, Natural" },
        ],
      });

      const draft = await request(app)
        .post(`/api/v1/admin/external-products/${external.id}/draft`)
        .set(panelHeaders(admin))
        .send();
      expect(draft.status, JSON.stringify(draft.body)).toBe(201);
      const product = await db.product.findUniqueOrThrow({
        where: { id: draft.body.productId as string },
        include: { images: true, category: true },
      });
      expect(product.category.slug).toBe("montessori-pikler");
      expect(product.images).toHaveLength(0);
      expect(product.description).not.toContain("Primer párrafo");

      // Una variante por color del sitio, con el precio de referencia.
      const variants = await db.productVariant.findMany({
        where: { productId: product.id },
        orderBy: { sortOrder: "asc" },
      });
      expect(product.optionName).toBe("Color");
      expect(variants.map((v) => [v.optionLabel, v.color, v.price])).toEqual([
        ["Blanco", "Blanco", 89990],
        ["Natural", "Natural", 89990],
      ]);

      // El editor recibe la referencia (texto y fotos del otro sitio, aparte).
      const edit = await request(app)
        .get(`/api/v1/admin/products/${product.id}`)
        .set(panelHeaders(admin));
      expect(edit.body.reference).toMatchObject({
        sourceLabel: "Monchy",
        url: "https://monchy.cl/producto/torre/",
        description: "Primer párrafo.\n\nSegundo párrafo.",
        imageUrls: ["https://monchy.cl/1.jpg", "https://monchy.cl/2.jpg"],
      });

      // No se publica con el texto provisional ni con el del otro sitio.
      await db.productImage.create({
        data: { productId: product.id, url: "/uploads/products/propia.webp", alt: "Torre" },
      });
      const patch = (body: object) =>
        request(app)
          .patch(`/api/v1/admin/products/${product.id}`)
          .set(panelHeaders(admin))
          .send(body);
      const provisional = await patch({ status: "active" });
      expect(provisional.status).toBe(422);
      expect(JSON.stringify(provisional.body)).toContain("descripción propia");

      await db.externalProduct.update({
        where: { id: external.id },
        data: {
          description:
            "Torre de aprendizaje para que los niños alcancen la mesa de la cocina con seguridad y autonomía.",
        },
      });
      const copiedAgain = await patch({
        status: "active",
        description:
          "Nuestra torre de aprendizaje para que los niños alcancen la mesa de la cocina con seguridad y autonomía.",
      });
      expect(copiedAgain.status).toBe(422);
      expect(JSON.stringify(copiedAgain.body)).toContain("sitio de origen");

      const own = await patch({
        status: "active",
        description:
          "Torre de pino hecha en nuestro taller: tu hijo sube solo y cocina contigo a la altura justa.",
      });
      expect(own.status, JSON.stringify(own.body)).toBe(200);
      expect(own.body.status).toBe("active");
    });
  });
});
