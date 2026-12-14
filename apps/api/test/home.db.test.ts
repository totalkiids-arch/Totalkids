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
