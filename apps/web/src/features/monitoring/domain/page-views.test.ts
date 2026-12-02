import { describe, expect, it } from "vitest";

import {
  activePreset,
  groupDays,
  lastDays,
  pageName,
  parseGrouping,
  parseMonitoringPeriod,
  reportsHref,
  visitStats,
  weekStart,
  type DayCount,
  type PageViewsReport,
} from "./page-views";

const TODAY = "2026-12-01";

describe("período del monitoreo", () => {
  it("sin nada, los últimos 30 días; con un atajo, los últimos N", () => {
    expect(parseMonitoringPeriod({}, TODAY)).toEqual({
      ok: true,
      period: { from: "2026-11-02", to: TODAY },
    });
    expect(parseMonitoringPeriod({ dias: "7" }, TODAY)).toEqual({
      ok: true,
      period: { from: "2026-11-25", to: TODAY },
    });
    expect(parseMonitoringPeriod({ dias: "12" }, TODAY).period).toEqual(lastDays(30, TODAY));
  });

  it("acepta un rango y rechaza fechas malas, al revés o de más de un año", () => {
    expect(parseMonitoringPeriod({ desde: "2026-01-01", hasta: "2026-01-31" }, TODAY)).toEqual({
      ok: true,
      period: { from: "2026-01-01", to: "2026-01-31" },
    });
    for (const params of [
      { desde: "2026-02-30" },
      { desde: "2026-03-01", hasta: "2026-02-01" },
      { desde: "2024-01-01", hasta: "2026-01-01" },
    ]) {
      const result = parseMonitoringPeriod(params, TODAY);
      expect(result.ok, JSON.stringify(params)).toBe(false);
      expect(result.period).toEqual(lastDays(30, TODAY));
    }
  });

  it("reconoce el atajo activo", () => {
    expect(activePreset(lastDays(7, TODAY), TODAY)).toBe(7);
    expect(activePreset({ from: "2026-11-20", to: TODAY }, TODAY)).toBeNull();
  });

  it("nombra las páginas", () => {
    expect(pageName("/")).toBe("Portada");
    expect(pageName("/producto/cuna-alta")).toBe("Producto: cuna-alta");
    expect(pageName("/categoria/mesas")).toBe("Categoría: mesas");
    expect(pageName("/producto/mesa-circular-junji", "Mesa circular JUNJI")).toBe(
      "Producto: Mesa circular JUNJI",
    );
    expect(pageName("/categoria/mesas", "Mesas")).toBe("Categoría: Mesas");
    // Las páginas fijas no cambian aunque venga un nombre.
    expect(pageName("/", "Otra")).toBe("Portada");
    expect(pageName("/otra")).toBe("/otra");
  });
});

/** Días seguidos desde `from`, con `views` = número de día y 1 visita cada uno. */
function run(from: string, count: number): DayCount[] {
  return Array.from({ length: count }, (_, i) => {
    const day = new Date(Date.parse(`${from}T00:00:00Z`) + i * 86_400_000)
      .toISOString()
      .slice(0, 10);
    return { day, views: i + 1, visits: 1 };
  });
}

describe("agrupación del gráfico", () => {
  it("lee ?agrupar= y, si no lo reconoce, agrupa por día", () => {
    expect(parseGrouping({})).toBe("dia");
    expect(parseGrouping({ agrupar: "semana" })).toBe("semana");
    expect(parseGrouping({ agrupar: ["mes", "dia"] })).toBe("mes");
    expect(parseGrouping({ agrupar: "año" })).toBe("dia");
  });

  it("la semana empieza el lunes", () => {
    expect(weekStart("2026-12-02")).toBe("2026-11-30"); // miércoles → lunes
    expect(weekStart("2026-11-30")).toBe("2026-11-30"); // lunes
    expect(weekStart("2026-12-06")).toBe("2026-11-30"); // domingo
    expect(weekStart("2027-01-01")).toBe("2026-12-28"); // cruza el año
  });

  it("por día deja una barra por día", () => {
    const days = run("2026-12-01", 3);
    expect(groupDays(days, "dia")).toEqual(
      days.map((d) => ({ from: d.day, to: d.day, views: d.views, visits: 1, partial: false })),
    );
  });

  it("por semana suma de lunes a domingo y marca las semanas cortadas", () => {
    // Miércoles 2 de diciembre al martes 15: parcial, completa, parcial.
    const buckets = groupDays(run("2026-12-02", 14), "semana");
    expect(buckets).toEqual([
      { from: "2026-12-02", to: "2026-12-06", views: 1 + 2 + 3 + 4 + 5, visits: 5, partial: true },
      {
        from: "2026-12-07",
        to: "2026-12-13",
        views: 6 + 7 + 8 + 9 + 10 + 11 + 12,
        visits: 7,
        partial: false,
      },
      { from: "2026-12-14", to: "2026-12-15", views: 13 + 14, visits: 2, partial: true },
    ]);
  });

  it("por mes suma del 1 al último día, también en febrero y al cambiar de año", () => {
    const buckets = groupDays(run("2026-12-01", 31 + 31 + 28), "mes");
    expect(buckets.map((b) => [b.from, b.to, b.visits, b.partial])).toEqual([
      ["2026-12-01", "2026-12-31", 31, false],
      ["2027-01-01", "2027-01-31", 31, false],
      ["2027-02-01", "2027-02-28", 28, false],
    ]);
    expect(groupDays(run("2026-12-15", 20), "mes").map((b) => b.partial)).toEqual([true, true]);
    // Las sumas no cambian al agrupar.
    const days = run("2026-11-03", 90);
    const total = (b: { views: number }[]) => b.reduce((sum, x) => sum + x.views, 0);
    expect(total(groupDays(days, "semana"))).toBe(total(days));
    expect(total(groupDays(days, "mes"))).toBe(total(days));
  });

  it("indicadores de visitas y enlace a Reportes con el mismo período", () => {
    const report = {
      totalVisits: 7,
      days: [
        { day: "2026-12-01", views: 9, visits: 3 },
        { day: "2026-12-02", views: 1, visits: 4 },
      ],
    } as PageViewsReport;
    expect(visitStats(report)).toEqual({
      dailyAverage: 3.5,
      bestDay: { day: "2026-12-02", visits: 4 },
    });
    expect(visitStats({ ...report, totalVisits: 0, days: [] }).bestDay).toBeNull();
    expect(reportsHref({ from: "2026-11-01", to: "2026-11-30" })).toBe(
      "/admin/reportes?desde=2026-11-01&hasta=2026-11-30",
    );
  });
});
