import { describe, expect, it } from "vitest";

import { toDraftProductId, toExternalPage, toQueuedCount } from "./external-products-api";

const item = {
  id: "0195f3a0-0000-7000-8000-000000000001",
  source: "clic_innova",
  sourceLabel: "Clic Innova",
  url: "https://www.clicinnova.cl/mesa-junji",
  name: "Mesa JUNJI",
  originCategory: "Mobiliario JUNJI",
  sku: null,
  price: 45000,
  previousPrice: 50000,
  priceDropped: true,
  currency: "CLP",
  priceNote: null,
  dimensions: "Alto 46 cm",
  materials: null,
  imageUrl: "https://cdnx.jumpseller.com/foto.png",
  status: "new",
  statusLabel: "Nuevo",
  firstSeenAt: "2026-12-01T03:00:00.000Z",
  lastSeenAt: "2026-12-05T03:00:00.000Z",
  priceChangedAt: "2026-12-05T03:00:00.000Z",
  importedProductId: null,
};

const body = {
  items: [item],
  meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
  counts: { new: 1, reviewed: 0, imported: 0, discarded: 0, gone: 0 },
  sources: [
    {
      source: "mobiland",
      label: "Mobiland",
      domain: "mobiland.cl",
      lastRun: {
        status: "blocked",
        statusLabel: "El sitio no permite la lectura",
        finishedAt: "2026-12-05T03:00:00.000Z",
        found: 0,
        created: 0,
        gone: 0,
        error: "pide verificación anti-bots",
      },
    },
    {
      source: "bracace",
      label: "Bracace",
      domain: "bracace.cl",
      lastRun: null,
      pending: { status: "running", requestedAt: "2026-12-05T03:00:00.000Z" },
      availableAt: null,
    },
  ],
};

describe("toExternalPage", () => {
  it("traduce la respuesta de la API", () => {
    const page = toExternalPage(body);
    expect(page).toMatchObject({ total: 1, page: 1, pageCount: 1, counts: { new: 1 } });
    expect(page.rows[0]).toMatchObject({ name: "Mesa JUNJI", priceDropped: true });
    expect(page.sources.map((s) => s.lastRun?.status ?? null)).toEqual(["blocked", null]);
    // Sin «pending» (API anterior) queda en null.
    expect(page.sources.map((s) => s.pending?.status ?? null)).toEqual([null, "running"]);
  });

  it("no acepta enlaces que no sean https; una foto rara se omite", () => {
    expect(() =>
      toExternalPage({ ...body, items: [{ ...item, url: "javascript:alert(1)" }] }),
    ).toThrow();
    const page = toExternalPage({ ...body, items: [{ ...item, imageUrl: "http://x.cl/a.png" }] });
    expect(page.rows[0]?.imageUrl).toBeNull();
  });

  it("lee el producto creado al pasarlo a tu catálogo", () => {
    expect(toDraftProductId({ productId: item.id, externalProduct: item })).toBe(item.id);
    expect(() => toDraftProductId({})).toThrow();
  });

  it("cuenta los sitios que quedaron en cola con «Revisar ahora»", () => {
    expect(toQueuedCount({ queued: ["monchy", "moos"], skipped: [] })).toBe(2);
    expect(() => toQueuedCount({ queued: ["otro"] })).toThrow();
  });
});
