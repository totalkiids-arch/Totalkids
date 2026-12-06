import { describe, expect, it } from "vitest";

import {
  brushStroke,
  combine,
  coverage,
  grow,
  magicWand,
  maskFromRgba,
  maskToRgba,
  workingSize,
} from "./color-mask";

/** Imagen RGBA de prueba: cada letra del dibujo es un color. */
function image(rows: string[]) {
  const colors: Record<string, [number, number, number, number]> = {
    W: [250, 250, 250, 255], // cubierta blanca
    w: [235, 235, 235, 255], // cubierta en sombra (parecida)
    B: [120, 80, 40, 255], // madera
    T: [0, 0, 0, 0], // fondo transparente
  };
  const width = rows[0]?.length ?? 0;
  const pixels = new Uint8ClampedArray(width * rows.length * 4);
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => pixels.set(colors[ch] ?? [0, 0, 0, 255], (y * width + x) * 4)),
  );
  return { pixels, size: { width, height: rows.length } };
}

const marked = (mask: Uint8Array) => [...mask].map((v) => (v ? 1 : 0)).join("");

describe("magicWand", () => {
  it("selecciona la zona conectada de color parecido, no la madera ni lo separado", () => {
    const { pixels, size } = image(["WWwB", "WwBW", "BBBW"]);
    const region = magicWand(pixels, size, 0, 0, 40);
    expect(marked(region)).toBe("1110" + "1100" + "0000");
  });

  it("con tolerancia baja deja fuera la sombra", () => {
    const { pixels, size } = image(["WWw", "BBB"]);
    expect(marked(magicWand(pixels, size, 0, 0, 5))).toBe("110000");
  });

  it("ignora el fondo transparente y los clics fuera de la foto", () => {
    const { pixels, size } = image(["WT", "WW"]);
    expect(marked(magicWand(pixels, size, 0, 0))).toBe("1011");
    expect(marked(magicWand(pixels, size, 9, 9))).toBe("0000");
  });
});

describe("edición de la máscara", () => {
  const size = { width: 5, height: 5 };

  it("grow ensancha un píxel en cruz", () => {
    const mask = new Uint8Array(25);
    mask[12] = 255;
    expect(marked(grow(mask, size, 1))).toBe("00000" + "00100" + "01110" + "00100" + "00000");
  });

  it("combine suma o resta una zona sin tocar la original", () => {
    const base = Uint8Array.from([255, 255, 0, 0]);
    const region = Uint8Array.from([0, 255, 255, 0]);
    expect(marked(combine(base, region, true))).toBe("1110");
    expect(marked(combine(base, region, false))).toBe("1000");
    expect(marked(base)).toBe("1100");
  });

  it("el pincel pinta un trazo continuo y borra con add=false", () => {
    const mask = new Uint8Array(25);
    brushStroke(mask, size, { x: 0, y: 2 }, { x: 4, y: 2 }, 0.5, true);
    expect(marked(mask).slice(10, 15)).toBe("11111");
    brushStroke(mask, size, { x: 2, y: 2 }, { x: 2, y: 2 }, 0.5, false);
    expect(marked(mask).slice(10, 15)).toBe("11011");
  });
});

describe("formato y tamaño", () => {
  it("la máscara va y vuelve como PNG blanco con transparencia", () => {
    const mask = Uint8Array.from([255, 0, 255]);
    const rgba = maskToRgba(mask);
    expect([...rgba.slice(0, 8)]).toEqual([255, 255, 255, 255, 255, 255, 255, 0]);
    expect(maskFromRgba(rgba)).toEqual(mask);
    expect(coverage(mask)).toBeCloseTo(2 / 3);
  });

  it("escala la foto a 1200 px en su lado mayor, sin agrandar las chicas", () => {
    expect(workingSize(2400, 1800)).toEqual({ width: 1200, height: 900 });
    expect(workingSize(800, 600)).toEqual({ width: 800, height: 600 });
  });
});
