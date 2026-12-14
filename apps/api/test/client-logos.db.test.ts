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

// «Nuestros clientes» (panel «Portada» y GET /home-content) contra totalkids_test,
// con el adaptador de disco en una carpeta temporal. Cada caso corre en una
// transacción que se deshace. Se omite sin TEST_DATABASE_URL.
const url = process.env.TEST_DATABASE_URL;
const PUBLIC_URL = "http://localhost:4000/uploads";
const api = (p: string) => `/api/v1${p}`;

type Issue = { path: string; message: string };
const issueAt = (body: { details?: { issues?: Issue[] } }, at: string) =>
  body.details?.issues?.find((i) => i.path === at)?.message;

describe.skipIf(!url)("/admin/client-logos y clients en /home-content (PostgreSQL real)", () => {
  const prisma = createPrismaClient(url ?? "");
  const dir = mkdtempSync(path.join(tmpdir(), "tk-clients-"));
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
    const folder = path.join(dir, "clients");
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
      await db.clientLogo.deleteMany();
      const app = buildTestApp({ prisma: db, imageStorage: storage });
      await fn({ db, app, h: panelHeaders(admin) });
    });
  }

  const create = (app: ReturnType<typeof buildTestApp>, h: Record<string, string>, name: string) =>
    request(app)
      .post(api("/admin/client-logos"))
      .set(h)
      .field("name", name)
      .attach("file", png(300, 120), { filename: "logo.png", contentType: "image/png" });

  it("solo el Administrador ve y edita los clientes", async () => {
    await scenario(async ({ app }) => {
      const res = await request(app).get(api("/admin/client-logos")).set(panelHeaders(operator));
      expect(res.status).toBe(403);
    });
  });

  it("agrega un cliente al final, lo oculta y la tienda solo ve los visibles", async () => {
    await scenario(async ({ app, h }) => {
      const before = stored().length;
      const a = await create(app, h, "  Jardín   Los Pinos ");
      expect(a.status).toBe(201);
      expect(a.body).toMatchObject({
        name: "Jardín Los Pinos",
        sortOrder: 1,
        active: true,
        image: { alt: "Jardín Los Pinos", width: 300, height: 120 },
      });
      expect(String(a.body.image.url)).toMatch(/^http:\/\/localhost:4000\/uploads\/clients\//);
      expect(stored().length).toBe(before + 1);

      const b = await create(app, h, "Municipalidad de Pucón");
      expect(b.body.sortOrder).toBe(2);

      const hidden = await request(app)
        .patch(api(`/admin/client-logos/${String(a.body.id)}`))
        .set(h)
        .send({ active: false });
      expect(hidden.status).toBe(200);
      expect(hidden.body.active).toBe(false);

      const pub = await request(app).get(api("/home-content"));
      expect(pub.body.clients.map((c: { name: string }) => c.name)).toEqual([
        "Municipalidad de Pucón",
      ]);
      const list = await request(app).get(api("/admin/client-logos")).set(h);
      expect(list.body.items).toHaveLength(2);
    });
  });

  it("valida el nombre y el archivo", async () => {
    await scenario(async ({ app, h }) => {
      const noName = await request(app)
        .post(api("/admin/client-logos"))
        .set(h)
        .attach("file", png(300, 120), { filename: "logo.png", contentType: "image/png" });
      expect(noName.status).toBe(422);
      expect(issueAt(noName.body, "name")).toBe("Escribe el nombre de la institución.");

      const noFile = await request(app).post(api("/admin/client-logos")).set(h).field("name", "X");
      expect(noFile.status).toBe(422);
      expect(issueAt(noFile.body, "file")).toBeDefined();

      const fake = await request(app)
        .post(api("/admin/client-logos"))
        .set(h)
        .field("name", "X")
        .attach("file", Buffer.from("no soy imagen"), {
          filename: "logo.png",
          contentType: "image/png",
        });
      expect(fake.status).toBe(422);
    });
  });

  it("reemplaza el logo y al eliminar borra el archivo", async () => {
    await scenario(async ({ app, h }) => {
      const before = stored().length;
      const created = await create(app, h, "Colegio Andino");
      const id = String(created.body.id);

      const put = await request(app)
        .put(api(`/admin/client-logos/${id}/image`))
        .set(h)
        .attach("file", png(200, 200), { filename: "b.png", contentType: "image/png" });
      expect(put.status).toBe(200);
      expect(put.body.image).toMatchObject({ width: 200, height: 200 });
      expect(stored().length).toBe(before + 1);

      const del = await request(app)
        .delete(api(`/admin/client-logos/${id}`))
        .set(h);
      expect(del.status).toBe(204);
      expect(stored().length).toBe(before);
      expect(
        (
          await request(app)
            .delete(api(`/admin/client-logos/${id}`))
            .set(h)
        ).status,
      ).toBe(404);
    });
  });

  it("eliminar un logo de origen no toca archivos ajenos al almacenamiento", async () => {
    await scenario(async ({ db, app, h }) => {
      const row = await db.clientLogo.create({
        data: { name: "Municipalidad de Angol", imageUrl: "/clientes/angol.webp" },
      });
      const del = await request(app)
        .delete(api(`/admin/client-logos/${row.id}`))
        .set(h);
      expect(del.status).toBe(204);
    });
  });
});
