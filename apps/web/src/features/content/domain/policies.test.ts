import { describe, expect, it } from "vitest";

import { POLICIES_UPDATED, POLICY_HIGHLIGHTS, POLICY_SECTIONS } from "./policies";

describe("políticas", () => {
  const ids = POLICY_SECTIONS.map((s) => s.id);

  it("tiene anclas únicas y aptas para la URL", () => {
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z-]+$/);
  });

  it("incluye las anclas que enlaza el resto del sitio", () => {
    // Pie de página, menú de ayuda, checkout, registro y formularios.
    for (const anchor of ["terminos", "compra", "despacho", "cambios", "garantia", "privacidad"]) {
      expect(ids).toContain(anchor);
    }
  });

  it("no deja secciones vacías", () => {
    for (const section of POLICY_SECTIONS) {
      expect(section.title.trim()).not.toBe("");
      expect(section.summary.trim()).not.toBe("");
      expect(section.body.length).toBeGreaterThan(0);
      for (const block of section.body) {
        if (typeof block !== "string") expect(block.list.length).toBeGreaterThan(0);
      }
    }
  });

  it("las tarjetas destacadas llevan a una sección que existe", () => {
    for (const item of POLICY_HIGHLIGHTS) expect(ids).toContain(item.href.slice(1));
  });

  it("la fecha de actualización es válida", () => {
    expect(POLICIES_UPDATED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(POLICIES_UPDATED))).toBe(false);
  });
});
