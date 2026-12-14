import { describe, expect, it } from "vitest";

import { isColorOptionName, MAX_COLOR_VARIANTS } from "../src/services/admin-catalog/common.js";

describe("isColorOptionName", () => {
  it("reconoce el color aunque no se llame exactamente «Color»", () => {
    expect(isColorOptionName("Color")).toBe(true);
    expect(isColorOptionName("tamano color")).toBe(true);
    expect(isColorOptionName("Tamaño y Color")).toBe(true);
    expect(isColorOptionName("Terminación")).toBe(true);
    expect(isColorOptionName("Tamaño")).toBe(false);
    expect(isColorOptionName("Colorido")).toBe(false);
    expect(isColorOptionName(null)).toBe(false);
  });

  it("como máximo 5 colores por producto", () => {
    expect(MAX_COLOR_VARIANTS).toBe(5);
  });
});
