import { describe, expect, it } from "vitest";

import { toPageViewsReport, toTopProducts } from "./page-views-api";

const body = {
  from: "2026-11-30",
  to: "2026-12-01",
  today: "2026-12-01",
  total: 5,
  dailyAverage: 2.5,
  todayViews: 3,
  totalVisits: 2,
  todayVisits: 1,
  bestDay: { day: "2026-12-01", views: 3 },
  days: [
    { day: "2026-11-30", views: 2, visits: 1 },
    { day: "2026-12-01", views: 3, visits: 1 },
  ],
  topPages: [
    { path: "/", views: 5 },
    { path: "/producto/mesa-circular-junji", views: 2, name: "Mesa circular JUNJI" },
  ],
  topCategories: [{ slug: "mesas", name: "Mesas", listViews: 2, productViews: 4 }],
};

describe("toPageViewsReport", () => {
  it("traduce la respuesta de la API", () => {
    expect(toPageViewsReport(body)).toEqual(body);
    expect(toPageViewsReport({ ...body, bestDay: null }).bestDay).toBeNull();
  });

  it("una respuesta inesperada cuenta como API no disponible", () => {
    expect(() => toPageViewsReport({ ...body, total: -1 })).toThrow();
    expect(() => toPageViewsReport(null)).toThrow();
    expect(() => toPageViewsReport({ ...body, totalVisits: undefined })).toThrow();
  });
});

describe("toTopProducts", () => {
  const top = {
    from: "2026-11-01",
    to: "2026-11-30",
    products: [{ name: "Cama nido", sku: "CN-1", units: 2, amount: 20_000 }],
  };

  it("traduce la respuesta de la API", () => {
    expect(toTopProducts(top)).toEqual(top);
  });

  it("una respuesta inesperada cuenta como API no disponible", () => {
    expect(() => toTopProducts({ ...top, products: [{ name: "x", units: -1 }] })).toThrow();
    expect(() => toTopProducts(null)).toThrow();
  });
});
