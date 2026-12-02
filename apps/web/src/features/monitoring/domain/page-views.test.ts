import { describe, expect, it } from "vitest";

import { activePreset, lastDays, pageName, parseMonitoringPeriod } from "./page-views";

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
    expect(pageName("/otra")).toBe("/otra");
  });
});
