import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createPrismaClient, type PrismaClient } from "../src/lib/prisma.js";
import { LocalDiskImageStorage } from "../src/services/images/local-disk.js";
import { buildTestApp } from "./helpers.js";
import { png } from "./image-fixtures.js";
import { inRollback, panelHeaders, panelSession } from "./panel-helpers.js";

// Portada editable (panel «Portada» y GET /home-content) contra totalkids_test,
// con el adaptador de disco en una carpeta temporal. Cada caso corre en una
// transacción que se deshace. Se omite sin TEST_DATABASE_URL.
const url = process.env.TEST_DATABASE_URL;
const PUBLIC_URL = "http://localhost:4000/uploads";
const api = (p: string) => `/api/v1${p}`;

type Issue = { path: string; message: string };
const issueAt = (body: { details?: { issues?: Issue[] } }, at: string) =>
  body.details?.issues?.find((i) => i.path === at)?.message;

const SLIDE = {
  eyebrow: "Novedades",
  title: "Nueva línea",
  highlight: "de colores",
  body: "Muebles de melamina en seis colores.",
  primaryLabel: "Ver catálogo",
  primaryHref: "/catalogo",
};

describe.skipIf(!url)(
  "/admin/home-slides, /admin/home-settings y /home-content (PostgreSQL real)",
  () => {
    const prisma = createPrismaClient(url ?? "");
    const dir = mkdtempSync(path.join(tmpdir(), "tk-home-"));
    const storage = new LocalDiskImageStorage(dir, PUBLIC_URL);
    let admin = "";
    let operator = "";

    beforeAll(async () => {
      admin = (await panelSession(prisma, "admin")).token;
      operator = (await panelSession(prisma, "operator")).token;
    });

    afterAll(async () => {
      rmSync(dir, { recursive: true, force: true });
      await prisma.$disconnect();
    });

    const stored = () => {
      const folder = path.join(dir, "home");
      return existsSync(folder) ? readdirSync(folder) : [];
    };

    async function scenario(
      fn: (s: {
        db: PrismaClient;
        app: ReturnType<typeof buildTestApp>;
        h: Record<string, string>;
      }) => Promise<void>,
    ) {
      await inRollback(prisma, async (db) => {
        await db.homeSlide.deleteMany();
        const app = buildTestApp({ prisma: db, imageStorage: storage });
        await fn({ db, app, h: panelHeaders(admin) });
      });
    }

    async function product(db: PrismaClient, slug: string, status: "active" | "draft" = "active") {
      const category = await db.category.upsert({
        where: { slug: "hs-mesas" },
        create: { slug: "hs-mesas", name: "Mesas (portada)" },
        update: {},
      });
      const row = await db.product.create({
        data: {
          categoryId: category.id,
          name: `Mesa ${slug}`,
          slug,
          summary: `Resumen ${slug}`,
          status,
          publishedAt: status === "active" ? new Date("2026-01-01") : null,
        },
      });
      await db.productVariant.createMany({
        data: [
          { productId: row.id, sku: `${slug}-1`, price: 129_990 },
          { productId: row.id, sku: `${slug}-2`, price: 149_990 },
        ],
      });
      return row;
    }

    const PRODUCT_SLIDE = { eyebrow: "Nuevo" };

    it("solo el Administrador; el Operador recibe 403", async () => {
      const app = buildTestApp({ prisma, imageStorage: storage });
      expect((await request(app).get(api("/admin/home-slides"))).status).toBe(401);
      const res = await request(app).get(api("/admin/home-slides")).set(panelHeaders(operator));
      expect(res.status).toBe(403);
    });

    it("crea, edita y oculta diapositivas; la tienda ve solo las activas en orden", async () => {
      await scenario(async ({ db, app, h }) => {
        const external = await request(app)
          .post(api("/admin/home-slides"))
          .set(h)
          .send({ ...SLIDE, primaryHref: "https://otro.cl" });
        expect(external.status).toBe(422);
        expect(issueAt(external.body, "primaryHref")).toContain("página de la tienda");

        const half = await request(app)
          .post(api("/admin/home-slides"))
          .set(h)
          .send({ ...SLIDE, secondaryLabel: "Cotizar" });
        expect(issueAt(half.body, "secondaryHref")).toBeDefined();

        const a = await request(app).post(api("/admin/home-slides")).set(h).send(SLIDE);
        expect(a.status).toBe(201);
        expect(a.body).toMatchObject({ sortOrder: 1, tint: "amarillo", illustration: "jirafa" });
        const b = await request(app)
          .post(api("/admin/home-slides"))
          .set(h)
          .send({ ...SLIDE, title: "Segunda", tint: "verde", illustration: null });
        expect(b.body.sortOrder).toBe(2);

        const edited = await request(app)
          .patch(api(`/admin/home-slides/${String(a.body.id)}`))
          .set(h)
          .send({ title: "  Muebles   nuevos ", active: false });
        expect(edited.status).toBe(200);
        expect(edited.body).toMatchObject({ title: "Muebles nuevos", active: false });

        const pub = await request(app).get(api("/home-content"));
        expect(pub.body.slides.map((s: { title: string }) => s.title)).toEqual(["Segunda"]);
        expect(pub.body.showWorkshopMap).toBe(true);
        expect(
          await db.auditLog.count({ where: { action: "home_slide.updated" } }),
        ).toBeGreaterThan(0);
      });
    });

    it("pone, reemplaza y quita la foto; al eliminar se borra el archivo", async () => {
      await scenario(async ({ app, h }) => {
        const before = stored().length;
        const slide = await request(app).post(api("/admin/home-slides")).set(h).send(SLIDE);
        const id = String(slide.body.id);
        const noAlt = await request(app)
          .put(api(`/admin/home-slides/${id}/image`))
          .set(h)
          .attach("file", png(800, 600), { filename: "a.png", contentType: "image/png" });
        expect(noAlt.status).toBe(422);

        const put = await request(app)
          .put(api(`/admin/home-slides/${id}/image`))
          .set(h)
          .field("alt", "Sala de jardín infantil")
          .attach("file", png(800, 600), { filename: "a.png", contentType: "image/png" });
        expect(put.status).toBe(200);
        expect(put.body.image).toMatchObject({ alt: "Sala de jardín infantil", width: 800 });
        expect(stored().length).toBe(before + 1);

        const removed = await request(app)
          .delete(api(`/admin/home-slides/${id}/image`))
          .set(h);
        expect(removed.body.image).toBeNull();
        expect(stored().length).toBe(before);

        expect(
          (
            await request(app)
              .delete(api(`/admin/home-slides/${id}`))
              .set(h)
          ).status,
        ).toBe(204);
        expect(
          (
            await request(app)
              .delete(api(`/admin/home-slides/${id}`))
              .set(h)
          ).status,
        ).toBe(404);
      });
    });

    it("diapositiva de producto: sin textos usa los del producto; la tienda la ve", async () => {
      await scenario(async ({ db, app, h }) => {
        const p = await product(db, "hs-mesa-1");
        const created = await request(app)
          .post(api("/admin/home-slides"))
          .set(h)
          .send({ ...PRODUCT_SLIDE, productId: p.id });
        expect(created.status).toBe(201);
        expect(created.body).toMatchObject({
          title: null,
          highlight: null,
          body: null,
          primaryLabel: null,
          primaryHref: null,
          product: {
            id: p.id,
            slug: "hs-mesa-1",
            name: "Mesa hs-mesa-1",
            summary: "Resumen hs-mesa-1",
            price: 129_990,
            priceVaries: true,
            visible: true,
          },
        });

        const pub = await request(app).get(api("/home-content"));
        expect(pub.body.slides).toHaveLength(1);
        expect(pub.body.slides[0].product).toMatchObject({ slug: "hs-mesa-1", price: 129_990 });
        expect(pub.body.slides[0].product.visible).toBeUndefined();

        const missing = await request(app)
          .post(api("/admin/home-slides"))
          .set(h)
          .send({ ...PRODUCT_SLIDE, productId: "0195f3a0-0000-7000-8000-000000000099" });
        expect(missing.status).toBe(422);
        expect(issueAt(missing.body, "productId")).toBe("Ese producto no existe.");

        const slogan = await request(app)
          .post(api("/admin/home-slides"))
          .set(h)
          .send({ ...SLIDE, title: null });
        expect(slogan.status).toBe(422);
        expect(issueAt(slogan.body, "title")).toBe("Escribe el título.");
      });
    });

    it("máximo 3 de producto visibles; oculta se acepta y no se puede activar una 4.ª", async () => {
      await scenario(async ({ db, app, h }) => {
        for (const n of [1, 2, 3]) {
          const p = await product(db, `hs-lim-${String(n)}`);
          const ok = await request(app)
            .post(api("/admin/home-slides"))
            .set(h)
            .send({ ...PRODUCT_SLIDE, productId: p.id });
          expect(ok.status).toBe(201);
        }
        const fourth = await product(db, "hs-lim-4");
        const over = await request(app)
          .post(api("/admin/home-slides"))
          .set(h)
          .send({ ...PRODUCT_SLIDE, productId: fourth.id });
        expect(over.status).toBe(422);
        expect(issueAt(over.body, "form")).toContain("hasta 3 diapositivas de producto");

        const hidden = await request(app)
          .post(api("/admin/home-slides"))
          .set(h)
          .send({ ...PRODUCT_SLIDE, productId: fourth.id, active: false });
        expect(hidden.status).toBe(201);
        const activate = await request(app)
          .patch(api(`/admin/home-slides/${String(hidden.body.id)}`))
          .set(h)
          .send({ active: true });
        expect(activate.status).toBe(422);

        // Una de eslogan no cuenta para el límite.
        const slogan = await request(app).post(api("/admin/home-slides")).set(h).send(SLIDE);
        expect(slogan.status).toBe(201);
      });
    });

    it("producto no visible: la tienda omite la diapositiva y el panel la marca", async () => {
      await scenario(async ({ db, app, h }) => {
        const draft = await product(db, "hs-borrador", "draft");
        const created = await request(app)
          .post(api("/admin/home-slides"))
          .set(h)
          .send({ ...PRODUCT_SLIDE, productId: draft.id, title: "Muy pronto" });
        expect(created.status).toBe(201);
        expect(created.body).toMatchObject({ title: "Muy pronto", product: { visible: false } });
        expect((await request(app).get(api("/home-content"))).body.slides).toHaveLength(0);

        const list = await request(app).get(api("/admin/home-slides")).set(h);
        expect(list.body.items[0].product.visible).toBe(false);

        // Quitar el producto exige los textos de eslogan.
        const unlink = await request(app)
          .patch(api(`/admin/home-slides/${String(created.body.id)}`))
          .set(h)
          .send({ productId: null });
        expect(unlink.status).toBe(422);
        expect(issueAt(unlink.body, "highlight")).toBe("Escribe el texto destacado.");
      });
    });

    it("oculta el mapa del taller y la tienda lo lee", async () => {
      await scenario(async ({ db, app, h }) => {
        const res = await request(app)
          .put(api("/admin/home-settings"))
          .set(h)
          .send({ showWorkshopMap: false });
        expect(res.body).toEqual({ showWorkshopMap: false });
        expect((await request(app).get(api("/home-content"))).body.showWorkshopMap).toBe(false);
        expect(
          await db.auditLog.count({ where: { action: "settings.workshop_map_hidden" } }),
        ).toBeGreaterThan(0);
      });
    });
  },
);
