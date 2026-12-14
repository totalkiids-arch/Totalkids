import { describe, expect, it } from "vitest";

import { isColorOption, swatchFor } from "./color-swatch";

describe("muestra de color", () => {
  it("reconoce colores y maderas sin importar tildes ni mayúsculas", () => {
    expect(swatchFor("Blanco")).toBe("#ffffff");
    expect(swatchFor("Madera natural")).toBe("#d9b27c");
    expect(swatchFor("Café")).toBe("#7a4e2d");
    expect(swatchFor("Azul marino")).toBe("#2f5fb3");
  });

  it("cubre los colores de la melamina: Blanco, Azul, Verde y Amarillo", () => {
    expect(swatchFor("Blanco")).toBe("#ffffff");
    expect(swatchFor("Azul")).toBe("#2f5fb3");
    expect(swatchFor("Verde")).toBe("#4caf6a");
    expect(swatchFor("Amarillo")).toBe("#f5c63c");
  });

  it("no inventa colores", () => {
    expect(swatchFor("1 plaza")).toBeNull();
    expect(swatchFor("Grande")).toBeNull();
    expect(swatchFor(null)).toBeNull();
  });

  it("detecta opciones de color por su nombre", () => {
    expect(isColorOption("Color")).toBe(true);
    expect(isColorOption("Terminación")).toBe(true);
    expect(isColorOption("Tamaño")).toBe(false);
    // Basta con que lo mencione: «tamano color», «Tamaño y color».
    expect(isColorOption("tamano color")).toBe(true);
    expect(isColorOption("Tamaño y Color")).toBe(true);
    expect(isColorOption("Colorido")).toBe(false);
    expect(isColorOption(null)).toBe(false);
  });
});
