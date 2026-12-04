import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createPrismaClient, type PrismaClient } from "../src/lib/prisma.js";
import { LocalDiskImageStorage } from "../src/services/images/local-disk.js";
import { buildTestApp } from "./helpers.js";
import { png, webp } from "./image-fixtures.js";

/** Comienzo de un MP4 (caja ftyp con la marca dada), relleno hasta `size` bytes. */
function mp4Bytes(brand = "isom", size = 1024): Buffer {
  const file = Buffer.alloc(size);
  file.writeUInt32BE(24, 0);
  file.write("ftyp", 4, "ascii");
  file.write(brand.padEnd(4, " "), 8, "ascii");
  return file;
}

/** Comienzo de un WebM: encabezado EBML con DocType "webm". */
function webmBytes(): Buffer {
  return Buffer.concat([
    Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x82, 0x84]),
    Buffer.from("webm", "ascii"),
    Buffer.alloc(512),
  ]);
}
import { inRollback, panelHeaders, panelSession } from "./panel-helpers.js";

// Trabajos realizados (panel y GET /works) contra totalkids_test, con el
// adaptador de disco en una carpeta temporal. Cada caso que escribe corre en una
// transacción que se deshace (inRollback). Se omite sin TEST_DATABASE_URL.
const url = process.env.TEST_DATABASE_URL;
const PUBLIC_URL = "http://localhost:4000/uploads";
const TWO_MB = 2 * 1024 * 1024;
const api = (p: string) => `/api/v1${p}`;

type Issue = { path: string; message: string };
const issueAt = (body: { details?: { issues?: Issue[] } }, at: string) =>
  body.details?.issues?.find((i) => i.path === at)?.message;

describe.skipIf(!url)("/admin/works y /works (PostgreSQL real)", () => {
  const prisma = createPrismaClient(url ?? "");
  const dir = mkdtempSync(path.join(tmpdir(), "tk-works-"));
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

  /** Archivos guardados en la carpeta de trabajos. */
  const stored = () => {
    const folder = path.join(dir, "works");
    return existsSync(folder) ? readdirSync(folder) : [];
  };

  async function scenario(
    fn: (s: {
      db: PrismaClient;
      app: ReturnType<typeof buildTestApp>;
      h: Record<string, string>;
      create: (body?: Record<string, unknown>) => Promise<string>;
      upload: (workId: string, file?: Buffer, alt?: string) => request.Test;
    }) => Promise<void>,
  ) {
    await inRollback(prisma, async (db) => {
      const app = buildTestApp({ prisma: db, imageStorage: storage });
      const h = panelHeaders(admin);
      await fn({
        db,
        app,
        h,
        create: async (body = {}) => {
          const res = await request(app)
            .post(api("/admin/works"))
            .set(h)
            .send({ title: "Sala cuna Los Pinos", commune: "Temuco", sortOrder: 1, ...body });
          expect(res.status, JSON.stringify(res.body)).toBe(201);
          return String(res.body.id);
        },
        upload: (workId, file = png(800, 600), alt = "Sala con cunas de madera") =>
          request(app)
            .post(api(`/admin/works/${workId}/photos`))
            .set(h)
            .field("alt", alt)
            .attach("file", file, { filename: "foto.png", contentType: "image/png" }),
      });
    });
  }

  it("permisos: Operador 403, sin sesión 401, sin CSRF 403 (también la subida)", async () => {
    const app = buildTestApp({ prisma, imageStorage: storage });
    expect((await request(app).get(api("/admin/works"))).status).toBe(401);
    expect((await request(app).get(api("/admin/works")).set(panelHeaders(operator))).status).toBe(
      403,
    );
    const create = await request(app)
      .post(api("/admin/works"))
      .set(panelHeaders(operator))
      .send({ title: "x", sortOrder: 1 });
    expect(create.status).toBe(403);
    expect(create.body.code).toBe("FORBIDDEN");

    const uploadPath = api(`/admin/works/${randomUUID()}/photos`);
    const upload = (headers: Record<string, string>) =>
      request(app)
        .post(uploadPath)
        .set(headers)
        .field("alt", "x")
        .attach("file", png(10, 10), "a.png");
    expect((await upload(panelHeaders(operator))).status).toBe(403);
    expect((await upload(panelHeaders())).status).toBe(401);
    expect((await upload(panelHeaders(admin, false))).body.code).toBe("CSRF_FAILED");
    expect(stored()).toEqual([]);
  });

  it("crea, lista, lee, edita y queda en el historial (área contenido)", () =>
    scenario(async ({ db, app, h, create }) => {
      const id = await create({ title: "  Jardín   Rayito  ", description: "", commune: "" });
      const detail = await request(app)
        .get(api(`/admin/works/${id}`))
        .set(h);
      expect(detail.status).toBe(200);
      expect(detail.body).toMatchObject({
        title: "Jardín Rayito",
        description: null,
        commune: null,
        sortOrder: 1,
        active: true,
        visible: false, // sin fotos no se muestra
        photoCount: 0,
        photos: [],
      });

      const list = await request(app).get(api("/admin/works")).set(h);
      expect(list.status).toBe(200);
      expect((list.body.items as { id: string }[]).some((w) => w.id === id)).toBe(true);

      const edit = await request(app)
        .patch(api(`/admin/works/${id}`))
        .set(h)
        .send({ commune: "Padre Las Casas", description: "Sala de nivel medio." });
      expect(edit.status).toBe(200);
      expect(edit.body).toMatchObject({
        commune: "Padre Las Casas",
        description: "Sala de nivel medio.",
      });

      const off = await request(app)
        .patch(api(`/admin/works/${id}`))
        .set(h)
        .send({ active: false });
      expect(off.body.active).toBe(false);

      const actions = await db.auditLog.findMany({
        where: { resourceType: "work", resourceId: id },
        orderBy: { createdAt: "asc" },
      });
      expect(actions.map((a) => a.action)).toEqual([
        "work.created",
        "work.updated",
        "work.deactivated",
      ]);

      const activity = await request(app).get(api("/admin/activity?area=contenido")).set(h);
      expect(activity.status).toBe(200);
      const entries = activity.body.items as { area: string; reference: { id: string } | null }[];
      expect(entries.some((e) => e.reference?.id === id && e.area === "contenido")).toBe(true);
    }));

  it("422 por campo: título, descripción, comuna y orden", () =>
    scenario(async ({ app, h, create }) => {
      const res = await request(app)
        .post(api("/admin/works"))
        .set(h)
        .send({
          title: "   ",
          description: "d".repeat(301),
          commune: "c".repeat(61),
          sortOrder: 100,
        });
      expect(res.status).toBe(422);
      expect(issueAt(res.body, "title")).toBe("Escribe el título del trabajo.");
      expect(issueAt(res.body, "description")).toBe("Usa 300 caracteres o menos.");
      expect(issueAt(res.body, "commune")).toBe("Usa 60 caracteres o menos.");
      expect(issueAt(res.body, "sortOrder")).toBe(
        "El orden debe ser un número entero entre 1 y 99.",
      );

      const long = await request(app)
        .post(api("/admin/works"))
        .set(h)
        .send({ title: "t".repeat(81), sortOrder: 1 });
      expect(issueAt(long.body, "title")).toBe("Usa 80 caracteres o menos.");

      const extra = await request(app)
        .post(api("/admin/works"))
        .set(h)
        .send({ title: "x", sortOrder: 1, slug: "nope" });
      expect(extra.status).toBe(422);

      const id = await create();
      const empty = await request(app)
        .patch(api(`/admin/works/${id}`))
        .set(h)
        .send({});
      expect(empty.status).toBe(422);
      const missing = await request(app)
        .patch(api(`/admin/works/${randomUUID()}`))
        .set(h)
        .send({ title: "x" });
      expect(missing.status).toBe(404);
    }));

  it("sube fotos: carpeta works, tamaño leído, 422 sin alt o con formato inválido, 413 sobre 2 MB", () =>
    scenario(async ({ db, app, h, create, upload }) => {
      const id = await create();
      const ok = await upload(id);
      expect(ok.status, JSON.stringify(ok.body)).toBe(201);
      expect(ok.body).toMatchObject({ alt: "Sala con cunas de madera", width: 800, height: 600 });
      expect(String(ok.body.url)).toMatch(new RegExp(`^${PUBLIC_URL}/works/[0-9a-f-]{36}\\.png$`));
      const file = path.basename(String(ok.body.url));
      expect(stored()).toContain(file);
      const served = await request(app).get(`/uploads/works/${file}`);
      expect(served.status).toBe(200);

      const second = await upload(id, webp(1200, 900), "Rincón de lectura");
      expect(second.body.sortOrder).toBe(1);

      const noAlt = await request(app)
        .post(api(`/admin/works/${id}/photos`))
        .set(h)
        .attach("file", png(10, 10), "a.png");
      expect(noAlt.status).toBe(422);
      expect(issueAt(noAlt.body, "alt")).toBe("Describe la foto para quien no puede verla.");

      const notImage = await upload(id, Buffer.from("hola, no soy una imagen"));
      expect(notImage.status).toBe(422);
      expect(issueAt(notImage.body, "file")).toBe(
        "Formato no permitido: usa una foto JPG, PNG o WebP o un video MP4, MOV o WebM.",
      );

      const big = await upload(id, png(10, 10, TWO_MB + 1));
      expect(big.status).toBe(413);

      const json = await request(app)
        .post(api(`/admin/works/${id}/photos`))
        .set(h)
        .send({ alt: "x" });
      expect(json.status).toBe(415);

      const audit = await db.auditLog.count({
        where: { resourceType: "work", resourceId: id, action: "work_photo.created" },
      });
      expect(audit).toBe(2);
    }));

  it("sube videos MP4/MOV y WebM (sin medidas); un video sobre 50 MB responde 413", () =>
    scenario(async ({ app, h, create }) => {
      const id = await create();
      const video = (file: Buffer, filename: string, contentType: string) =>
        request(app)
          .post(api(`/admin/works/${id}/photos`))
          .set(h)
          .field("alt", "Recorrido por la sala")
          .attach("file", file, { filename, contentType });

      const mp4 = await video(mp4Bytes(), "sala.mov", "video/quicktime");
      expect(mp4.status, JSON.stringify(mp4.body)).toBe(201);
      expect(mp4.body).toMatchObject({ kind: "video", width: null, height: null });
      expect(String(mp4.body.url)).toMatch(/\/works\/[0-9a-f-]{36}\.mp4$/);
      const served = await request(app).get(
        `/uploads/works/${path.basename(String(mp4.body.url))}`,
      );
      expect(served.status).toBe(200);
      expect(served.headers["content-type"]).toMatch(/^video\/mp4/);

      const webm = await video(webmBytes(), "sala.webm", "video/webm");
      expect(webm.status).toBe(201);
      expect(String(webm.body.url)).toMatch(/\.webm$/);

      // Una foto HEIC/AVIF usa el mismo contenedor que MP4: no pasa como video.
      const heic = await video(mp4Bytes("heic"), "foto.heic", "image/heic");
      expect(heic.status).toBe(422);

      const big = await video(mp4Bytes("isom", 50 * 1024 * 1024 + 1), "largo.mp4", "video/mp4");
      expect(big.status).toBe(413);
    }));

  it("límite de 8 fotos: la 9.ª responde 422 y no deja archivo", () =>
    scenario(async ({ db, create, upload }) => {
      const id = await create();
      for (let i = 0; i < 8; i++) {
        expect((await upload(id, png(10 + i, 10), `Foto ${String(i + 1)}`)).status).toBe(201);
      }
      const before = stored().length;
      const ninth = await upload(id);
      expect(ninth.status).toBe(422);
      expect(issueAt(ninth.body, "file")).toBe(
        "Un trabajo admite hasta 8 fotos. Elimina una antes de subir otra.",
      );
      expect(stored().length).toBe(before);
      expect(await db.workPhoto.count({ where: { workId: id } })).toBe(8);
    }));

  it("edita el texto alternativo, reordena y borra una foto (también el archivo)", () =>
    scenario(async ({ app, h, create, upload }) => {
      const id = await create();
      const a = (await upload(id, png(10, 10), "Primera")).body as { id: string; url: string };
      const b = (await upload(id, png(20, 20), "Segunda")).body as { id: string; url: string };
      const base = api(`/admin/works/${id}/photos`);

      const alt = await request(app).patch(`${base}/${a.id}`).set(h).send({ alt: "Portada" });
      expect(alt.status).toBe(200);
      expect(alt.body.alt).toBe("Portada");
      const blank = await request(app).patch(`${base}/${a.id}`).set(h).send({ alt: " " });
      expect(blank.status).toBe(422);

      const order = await request(app)
        .put(`${base}/order`)
        .set(h)
        .send({ photoIds: [b.id, a.id] });
      expect(order.status).toBe(200);
      expect((order.body.items as { id: string }[]).map((p) => p.id)).toEqual([b.id, a.id]);
      const partial = await request(app)
        .put(`${base}/order`)
        .set(h)
        .send({ photoIds: [b.id] });
      expect(partial.status).toBe(422);

      const file = path.basename(a.url);
      expect(stored()).toContain(file);
      expect((await request(app).delete(`${base}/${a.id}`).set(h)).status).toBe(204);
      expect(stored()).not.toContain(file);
      expect((await request(app).delete(`${base}/${a.id}`).set(h)).status).toBe(404);
    }));

  it("reordena los trabajos (todos, una vez cada uno)", () =>
    scenario(async ({ db, app, h, create }) => {
      await create({ title: "Uno", sortOrder: 1 });
      await create({ title: "Dos", sortOrder: 2 });
      const all = (await db.work.findMany()).map((w) => w.id).reverse();
      const res = await request(app).put(api("/admin/works/order")).set(h).send({ workIds: all });
      expect(res.status).toBe(200);
      expect((res.body.items as { id: string }[]).map((w) => w.id)).toEqual(all);
      const partial = await request(app)
        .put(api("/admin/works/order"))
        .set(h)
        .send({ workIds: all.slice(1) });
      expect(partial.status).toBe(422);
    }));

  it("eliminar un trabajo borra sus fotos y sus archivos, y queda en el historial", () =>
    scenario(async ({ db, app, h, create, upload }) => {
      const id = await create({ title: "Dormitorio Montessori" });
      const files = [
        path.basename(String((await upload(id)).body.url)),
        path.basename(String((await upload(id)).body.url)),
      ];
      expect(stored()).toEqual(expect.arrayContaining(files));

      const del = await request(app)
        .delete(api(`/admin/works/${id}`))
        .set(h);
      expect(del.status).toBe(204);
      expect(await db.work.findUnique({ where: { id } })).toBeNull();
      expect(await db.workPhoto.count({ where: { workId: id } })).toBe(0);
      for (const file of files) expect(stored()).not.toContain(file);

      const audit = await db.auditLog.findFirst({
        where: { resourceType: "work", resourceId: id, action: "work.deleted" },
      });
      expect(audit?.details).toMatchObject({ title: "Dormitorio Montessori" });
      expect(
        (
          await request(app)
            .delete(api(`/admin/works/${id}`))
            .set(h)
        ).status,
      ).toBe(404);
    }));

  it("GET /works: solo activos con fotos, en orden y sin datos internos", () =>
    scenario(async ({ app, h, create, upload }) => {
      const second = await create({ title: "B visible", sortOrder: 2 });
      const first = await create({ title: "A visible", sortOrder: 1, commune: "Angol" });
      const inactive = await create({ title: "Inactivo", sortOrder: 1 });
      const empty = await create({ title: "Sin fotos", sortOrder: 1 });
      for (const id of [second, first, inactive]) await upload(id);
      await upload(first, png(30, 30), "Segunda foto");
      await request(app)
        .patch(api(`/admin/works/${inactive}`))
        .set(h)
        .send({ active: false });

      // Sin sesión.
      const res = await request(app).get(api("/works"));
      expect(res.status).toBe(200);
      const items = res.body.items as { id: string }[];
      const ids = items.map((w) => w.id);
      expect(ids).not.toContain(inactive);
      expect(ids).not.toContain(empty);
      expect(ids.indexOf(first)).toBeLessThan(ids.indexOf(second));

      const work = items.find((w) => w.id === first);
      expect(Object.keys(work ?? {}).sort()).toEqual(
        ["commune", "description", "id", "photos", "title"].sort(),
      );
      expect(work).toMatchObject({
        title: "A visible",
        commune: "Angol",
        photos: [{ alt: "Sala con cunas de madera" }, { alt: "Segunda foto" }],
      });
      const photo = (work as unknown as { photos: Record<string, unknown>[] }).photos[0] ?? {};
      expect(Object.keys(photo).sort()).toEqual(["alt", "height", "kind", "url", "width"]);
      expect(photo.kind).toBe("image");
      expect(String(photo.url)).toMatch(/^http:\/\/localhost:4000\/uploads\/works\//);
    }));
});
