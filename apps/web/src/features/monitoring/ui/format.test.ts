import { describe, expect, it } from "vitest";

import { formatBucket } from "./format";

describe("nombre de las barras", () => {
  it("día, semana y mes, con las parciales marcadas en el detalle", () => {
    const day = { from: "2026-12-01", to: "2026-12-01", partial: false };
    expect(formatBucket(day, "dia")).toBe("1 dic");
    const week = { from: "2026-12-07", to: "2026-12-13", partial: false };
    expect(formatBucket(week, "semana")).toBe("7 dic");
    expect(formatBucket(week, "semana", true)).toBe("Semana del 7 dic al 13 dic de 2026");
    expect(formatBucket({ ...week, from: "2026-12-09", partial: true }, "semana", true)).toBe(
      "Semana del 9 dic al 13 dic de 2026 (parcial)",
    );
    const month = { from: "2026-12-01", to: "2026-12-31", partial: false };
    expect(formatBucket(month, "mes")).toBe("dic 26");
    expect(formatBucket(month, "mes", true)).toBe("Diciembre de 2026");
    expect(formatBucket({ ...month, to: "2026-12-15", partial: true }, "mes", true)).toBe(
      "Diciembre de 2026 (parcial: del 1 dic al 15 dic)",
    );
  });
});
