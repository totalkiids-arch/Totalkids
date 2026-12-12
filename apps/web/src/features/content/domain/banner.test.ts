import { describe, expect, it } from "vitest";

import { FALLBACK_HREF, isInternalHref, safeBannerHref } from "./banner";

describe("isInternalHref", () => {
  it("acepta rutas internas, con consulta y ancla", () => {
    expect(isInternalHref("/")).toBe(true);
    expect(isInternalHref("/catalogo")).toBe(true);
    expect(isInternalHref("/catalogo?categoria=junji")).toBe(true);
    expect(isInternalHref("/servicios#salas")).toBe(true);
  });

  it("rechaza enlaces externos, protocolos y rutas engañosas", () => {
    for (const href of [
      "",
      "catalogo",
      "http://ejemplo.cl",
      "https://ejemplo.cl/catalogo",
      "javascript:alert(1)",
      " javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      "data:text/html,hola",
      "mailto:hola@ejemplo.cl",
      "//ejemplo.cl",
      "/\\ejemplo.cl",
      "/catalogo con espacio",
      "/catalogo\n",
      `/${"a".repeat(200)}`,
    ]) {
      expect(isInternalHref(href), href).toBe(false);
    }
  });
});

describe("safeBannerHref", () => {
  it("devuelve el catálogo si el destino no es seguro", () => {
    expect(safeBannerHref("/servicios")).toBe("/servicios");
    expect(safeBannerHref("javascript:alert(1)")).toBe(FALLBACK_HREF);
  });
});
