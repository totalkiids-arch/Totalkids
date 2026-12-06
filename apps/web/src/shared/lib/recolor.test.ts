import { describe, expect, it } from "vitest";

import { featherMask, parseHexColor, recolorLayer } from "./recolor";

describe("pintado de la zona", () => {
  it("lee colores hexadecimales", () => {
    expect(parseHexColor("#2f5fb3")).toEqual([47, 95, 179]);
    expect(parseHexColor("#FFF")).toEqual([255, 255, 255]);
    expect(parseHexColor("azul")).toBeNull();
  });

  it("suaviza el borde de la máscara sin cambiar el interior", () => {
    const size = { width: 5, height: 1 };
    const soft = featherMask(Uint8Array.from([0, 0, 255, 255, 255]), size, 1);
    expect([...soft]).toEqual([0, 85, 170, 255, 255]);
    expect(featherMask(Uint8Array.from([255]), { width: 1, height: 1 }, 0)).toEqual(
      Uint8Array.from([255]),
    );
  });

  it("recolorea conservando luces y sombras, y deja transparente lo que no se pinta", () => {
    // Cubierta gris con una sombra y un reflejo; el último píxel no se pinta.
    const pixels = new Uint8ClampedArray([
      200, 200, 200, 255, 100, 100, 100, 255, 255, 255, 255, 255, 120, 80, 40, 255,
    ]);
    const alpha = Uint8Array.from([255, 255, 255, 0]);
    const blue = [47, 95, 179] as const;
    const layer = recolorLayer(pixels, alpha, blue);
    const px = (i: number) => [...layer.slice(i * 4, i * 4 + 4)];
    // Media de luz ≈ 0,725: el gris queda algo más claro que el azul, la sombra más oscura.
    const [lit, shade, shine, outside] = [px(0), px(1), px(2), px(3)];
    expect(shade[2]).toBeLessThan(blue[2]);
    expect(lit[2]).toBeGreaterThan(blue[2]);
    expect(shine[2]).toBeGreaterThan(lit[2] ?? 0);
    // Sigue siendo azul: el azul domina en las tres.
    for (const p of [lit, shade, shine]) expect(p[2]).toBeGreaterThan(p[0] ?? 0);
    expect(lit[3]).toBe(255);
    expect(outside).toEqual([0, 0, 0, 0]);
  });

  it("con un color igual al de la foto la deja casi igual (blanco sobre blanco)", () => {
    const pixels = new Uint8ClampedArray([240, 240, 240, 255, 230, 230, 230, 255]);
    const layer = recolorLayer(pixels, Uint8Array.from([255, 255]), [255, 255, 255]);
    expect(layer[0]).toBeGreaterThan(245);
    expect(layer[4]).toBeGreaterThan(240);
  });

  it("sin zona marcada no pinta nada", () => {
    const pixels = new Uint8ClampedArray([200, 200, 200, 255]);
    expect([...recolorLayer(pixels, Uint8Array.from([0]), [47, 95, 179])]).toEqual([0, 0, 0, 0]);
  });
});
