import request from "supertest";
import { describe, expect, it } from "vitest";

import { parseSnapshot } from "../src/services/external-catalog/snapshot.js";
import { cleanScraped, isFromSource } from "../src/services/external-catalog/sources.js";
import { buildTestApp, csrfHeaders } from "./helpers.js";

// Catálogo externo JUNJI sin base de datos: qué se acepta de un sitio y la
// protección de las rutas. La sincronización y el panel: external-catalog.db.test.ts.
const item = (extra: Record<string, unknown> = {}) => ({
  externalId: "silla-junji",
  url: "https://www.clicinnova.cl/silla-junji",
  name: "  Silla   Párvulo JUNJI ",
  price: 22000,
  ...extra,
});

describe("lo que trae un sitio", () => {
  it("acepta solo enlaces https del propio sitio (o sus subdominios)", () => {
    expect(isFromSource("https://www.clicinnova.cl/x", "clic_innova")).toBe(true);
    expect(isFromSource("https://clicinnova.cl/x", "clic_innova")).toBe(true);
    expect(isFromSource("http://www.clicinnova.cl/x", "clic_innova")).toBe(false);
    expect(isFromSource("https://clicinnova.cl.evil.com/x", "clic_innova")).toBe(false);
    expect(isFromSource("https://mobiland.cl/x", "clic_innova")).toBe(false);
    expect(isFromSource("no es url", "clic_innova")).toBe(false);
  });

  it("limpia los textos, deja fuera lo inválido y los repetidos", () => {
    const { products, rejected } = cleanScraped("clic_innova", [
      item(),
      item({ name: "Repetida", price: 25000 }),
      item({ externalId: "otro-sitio", url: "https://mobiland.cl/x" }),
      item({ externalId: "sin-nombre", name: "   " }),
      item({ externalId: "precio-raro", price: -5 }),
      item({ externalId: "a-cotizar", price: null, imageUrl: "http://inseguro.cl/foto.jpg" }),
      "basura",
    ]);
    expect(rejected).toBe(4);
    expect(products.map((p) => [p.externalId, p.name, p.price])).toEqual([
      ["silla-junji", "Repetida", 25000],
      ["a-cotizar", "Silla Párvulo JUNJI", null],
    ]);
    expect(products[1]?.imageUrl).toBeNull();
  });
});

describe("rutas del catálogo externo", () => {
  const app = buildTestApp();

  it("exigen sesión del panel", async () => {
    expect((await request(app).get("/api/v1/admin/external-products")).status).toBe(401);
    const id = "0195f3a0-0000-7000-8000-000000000001";
    expect((await request(app).get(`/api/v1/admin/external-products/${id}`)).status).toBe(401);
    expect(
      (await request(app).post("/api/v1/admin/external-products/sync").set(csrfHeaders())).status,
    ).toBe(401);
  });
});

describe("archivo del catálogo entregado", () => {
  it("acepta el formato de catalog:scrape y rechaza lo demás", () => {
    const ok = parseSnapshot({
      version: 1,
      scrapedAt: "2026-12-05T18:00:00.000Z",
      sources: {
        clic_innova: { status: "ok", scrapedAt: "2026-12-05T18:00:00.000Z", products: [item()] },
        mobiland: {
          status: "blocked",
          scrapedAt: "2026-12-05T18:00:00.000Z",
          error: "pide verificación anti-bots",
        },
      },
    });
    expect(Object.keys(ok.sources)).toEqual(["clic_innova", "mobiland"]);
    for (const bad of [
      {},
      { version: 2, scrapedAt: "2026-12-05T18:00:00.000Z", sources: {} },
      { version: 1, scrapedAt: "ayer", sources: {} },
      {
        version: 1,
        scrapedAt: "2026-12-05T18:00:00.000Z",
        sources: { otra: { status: "ok", scrapedAt: "2026-12-05T18:00:00.000Z", products: [] } },
      },
    ]) {
      expect(() => parseSnapshot(bad), JSON.stringify(bad)).toThrow();
    }
  });
});
