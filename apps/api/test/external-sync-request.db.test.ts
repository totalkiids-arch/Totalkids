import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createLogger } from "../src/lib/logger.js";
import { createPrismaClient, type PrismaClient } from "../src/lib/prisma.js";
import { recordSyncFailure } from "../src/services/external-catalog/sync.js";
import {
  createExternalSyncJob,
  STALE_RUNNING_MS,
} from "../src/services/external-catalog/sync-requests.js";
import type { CollectOutcome } from "../src/services/external-catalog/collect.js";
import { buildTestApp } from "./helpers.js";
import { inRollback, panelHeaders, panelSession } from "./panel-helpers.js";

// «Revisar ahora» del catálogo externo contra totalkids_test, en transacciones que se deshacen.
const url = process.env.TEST_DATABASE_URL;

const logger = createLogger("silent", false);
const item = (id: string) => ({
  externalId: id,
  url: `https://www.monchy.cl/${id}`,
  name: `Cama ${id}`,
  price: 99990,
});

describe.skipIf(!url)("revisión del catálogo externo desde el panel (PostgreSQL real)", () => {
  const prisma = createPrismaClient(url ?? "");
  let admin = "";
  let operator = "";

  beforeAll(async () => {
    admin = (await panelSession(prisma, "admin")).token;
    operator = (await panelSession(prisma, "operator")).token;
  });
  afterAll(() => prisma.$disconnect());

  const run = (fn: (db: PrismaClient) => Promise<void>) => inRollback(prisma, fn);
  const post = (db: PrismaClient, body: object, token = admin) =>
    request(buildTestApp({ prisma: db }))
      .post("/api/v1/admin/external-products/sync")
      .set(panelHeaders(token))
      .send(body);
  const job = (db: PrismaClient, outcome: CollectOutcome, now?: () => Date) =>
    createExternalSyncJob({
      prisma: db,
      logger,
      config: { intervalMs: 1000 },
      collect: () => Promise.resolve(outcome),
      now,
    });

  it("encola un sitio una sola vez y el panel lo muestra en cola; solo Administrador", async () => {
    await run(async (db) => {
      expect((await post(db, { source: "monchy" }, operator)).status).toBe(403);
      expect((await post(db, { source: "no-existe" })).status).toBe(422);

      const first = await post(db, { source: "monchy" });
      expect(first.status, JSON.stringify(first.body)).toBe(202);
      expect(first.body).toEqual({ queued: ["monchy"], skipped: [] });

      const again = await post(db, { source: "monchy" });
      expect(again.status).toBe(409);
      expect(again.body.message).toMatch(/ya está en cola/);

      const list = await request(buildTestApp({ prisma: db }))
        .get("/api/v1/admin/external-products")
        .set(panelHeaders(admin));
      const monchy = (
        list.body.sources as { source: string; pending: { status: string } | null }[]
      ).find((s) => s.source === "monchy");
      expect(monchy?.pending?.status).toBe("queued");

      const audit = await db.auditLog.findFirst({
        where: { action: "external_sync.requested", resourceId: "monchy" },
      });
      expect(audit).not.toBeNull();
    });
  });

  it("el worker revisa lo pedido, guarda el resultado y respeta la espera antes de otra", async () => {
    await run(async (db) => {
      expect((await post(db, { source: "monchy" })).status).toBe(202);

      const result = await job(db, { status: "ok", items: [item("a"), item("b")] }).runOnce();
      expect(result).toMatchObject({ source: "monchy", status: "ok" });
      expect(await db.externalProduct.count({ where: { source: "monchy" } })).toBe(2);
      const request_ = await db.externalSyncRequest.findFirstOrThrow({
        where: { source: "monchy" },
      });
      expect(request_.status).toBe("done");
      expect((await job(db, { status: "ok", items: [] }).runOnce()).source).toBeNull();

      // Revisado recién: hay que esperar.
      const soon = await post(db, { source: "monchy" });
      expect(soon.status).toBe(409);
      expect(soon.body.message).toMatch(/se revisó hace poco/);
      const list = await request(buildTestApp({ prisma: db }))
        .get("/api/v1/admin/external-products")
        .set(panelHeaders(admin));
      const monchy = (
        list.body.sources as { source: string; pending: unknown; availableAt: string | null }[]
      ).find((s) => s.source === "monchy");
      expect(monchy?.pending).toBeNull();
      expect(monchy?.availableAt).not.toBeNull();
    });
  });

  it("un sitio que bloquea queda «bloqueado» y «todos» salta lo que no se puede", async () => {
    await run(async (db) => {
      await recordSyncFailure(db, "crella", "blocked", "HTTP 429", { startedAt: new Date() });
      const all = await post(db, {});
      expect(all.status, JSON.stringify(all.body)).toBe(202);
      expect(all.body.queued).not.toContain("crella");
      expect(all.body.skipped).toContainEqual(
        expect.objectContaining({ source: "crella", reason: "recent" }),
      );

      // Se revisan en orden de pedido; el primero se bloquea.
      const first = await job(db, { status: "blocked", error: "HTTP 429" }).runOnce();
      expect(first.status).toBe("blocked");
      const last = await db.externalSyncRun.findFirstOrThrow({
        where: { source: first.source ?? undefined },
        orderBy: { finishedAt: "desc" },
      });
      expect(last).toMatchObject({ status: "blocked", error: "HTTP 429" });
    });
  });

  it("da por fallida una revisión en curso de un worker que murió", async () => {
    await run(async (db) => {
      const started = new Date(Date.now() - STALE_RUNNING_MS - 60_000);
      await db.externalSyncRequest.create({
        data: { source: "moos", status: "running", startedAt: started },
      });
      const result = await job(db, { status: "ok", items: [] }).runOnce();
      expect(result).toMatchObject({ source: null, released: 1 });
      expect(
        (await db.externalSyncRequest.findFirstOrThrow({ where: { source: "moos" } })).status,
      ).toBe("failed");
    });
  });
});
