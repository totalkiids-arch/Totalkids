import { describe, expect, it, vi } from "vitest";

// La acción de servidor no se usa aquí: solo la ruta que se envía.
vi.mock("./page-view-actions", () => ({ recordPageViewAction: vi.fn() }));

const { trackedPath } = await import("./page-view-tracker");

describe("ruta que se cuenta", () => {
  it("el catálogo lleva solo su categoría; el resto, la ruta sola", () => {
    expect(trackedPath("/catalogo", "mesas")).toBe("/catalogo?categoria=mesas");
    expect(trackedPath("/catalogo", null)).toBe("/catalogo");
    expect(trackedPath("/catalogo", "")).toBe("/catalogo");
    expect(trackedPath("/producto/cuna", "mesas")).toBe("/producto/cuna");
    expect(trackedPath("/catalogo", "a b&c")).toBe("/catalogo?categoria=a+b%26c");
  });
});
