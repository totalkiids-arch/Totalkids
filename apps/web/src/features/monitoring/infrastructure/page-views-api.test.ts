import { describe, expect, it } from "vitest";

import { toPageViewsReport } from "./page-views-api";

const body = {
  from: "2026-11-30",
  to: "2026-12-01",
  today: "2026-12-01",
  total: 5,
  dailyAverage: 2.5,
  todayViews: 3,
  bestDay: { day: "2026-12-01", views: 3 },
  days: [
    { day: "2026-11-30", views: 2 },
    { day: "2026-12-01", views: 3 },
  ],
  topPages: [{ path: "/", views: 5 }],
};

describe("toPageViewsReport", () => {
  it("traduce la respuesta de la API", () => {
    expect(toPageViewsReport(body)).toEqual(body);
    expect(toPageViewsReport({ ...body, bestDay: null }).bestDay).toBeNull();
  });

  it("una respuesta inesperada cuenta como API no disponible", () => {
    expect(() => toPageViewsReport({ ...body, total: -1 })).toThrow();
    expect(() => toPageViewsReport(null)).toThrow();
  });
});
