import { describe, expect, it, vi } from "vitest";

// La acción de servidor no se usa aquí: solo la ruta que se envía.
vi.mock("./page-view-actions", () => ({ recordPageViewAction: vi.fn() }));

const { trackedPath } = await import("./page-view-tracker");

describe("ruta que se cuenta", () => {
  it("una categoría se envía como /catalogo?categoria=; el resto, la ruta sola", () => {
    expect(trackedPath("/catalogo/mesas")).toBe("/catalogo?categoria=mesas");
    expect(trackedPath("/catalogo")).toBe("/catalogo");
    expect(trackedPath("/producto/cuna")).toBe("/producto/cuna");
    expect(trackedPath("/catalogo/a%20b%26c")).toBe("/catalogo?categoria=a+b%26c");
    // Una ruta mal codificada se cuenta tal cual, sin romper.
    expect(trackedPath("/catalogo/%E0%A4%A")).toBe("/catalogo/%E0%A4%A");
  });
});
