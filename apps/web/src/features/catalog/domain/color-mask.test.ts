import { fileURLToPath } from "node:url";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import {
  brushStroke,
  combine,
  coverage,
  detectBackground,
  grow,
  LARGE_ZONE,
  magicWand,
  maskFromRgba,
  maskToRgba,
  pointInPhoto,
  without,
  workingSize,
} from "./color-mask";

/** Imagen RGBA de prueba: cada letra del dibujo es un color. */
function image(rows: string[]) {
  const colors: Record<string, [number, number, number, number]> = {
    F: [255, 255, 255, 255], // fondo blanco de la foto
    G: [214, 206, 199, 255], // cubierta gris clara (como la mesa del catálogo)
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

describe("fondo protegido", () => {
  it("detecta el blanco conectado al borde, no la cubierta ni el blanco encerrado", () => {
    const { pixels, size } = image(["FFFFF", "FGGGF", "FGFGF", "FGGGF", "FFFFF"]);
    expect(marked(detectBackground(pixels, size))).toBe(
      "11111" + "10001" + "10001" + "10001" + "11111",
    );
  });

  it("cuenta como fondo lo transparente", () => {
    const { pixels, size } = image(["TG", "GG"]);
    expect(marked(detectBackground(pixels, size))).toBe("1000");
  });

  it("la varita no entra al fondo aunque la tolerancia sea máxima, ni parte desde él", () => {
    const { pixels, size } = image(["FFFF", "FGGF", "FFFF"]);
    const background = detectBackground(pixels, size);
    expect(marked(magicWand(pixels, size, 1, 1, 255))).toBe("111111111111");
    expect(marked(magicWand(pixels, size, 1, 1, 255, background))).toBe("0000" + "0110" + "0000");
    expect(coverage(magicWand(pixels, size, 0, 0, 40, background))).toBe(0);
  });

  it("grow y el pincel no pintan el fondo; el pincel sí borra", () => {
    const { pixels, size } = image(["FFFF", "FGGF", "FFFF"]);
    const background = detectBackground(pixels, size);
    const region = magicWand(pixels, size, 1, 1, 40, background);
    expect(marked(grow(region, size, 2, background))).toBe("0000" + "0110" + "0000");

    const mask = new Uint8Array(12);
    brushStroke(mask, size, { x: 0, y: 1 }, { x: 3, y: 1 }, 3, true, background);
    expect(marked(mask)).toBe("0000" + "0110" + "0000");
    brushStroke(mask, size, { x: 1, y: 1 }, { x: 1, y: 1 }, 0.5, false, background);
    expect(marked(mask)).toBe("0000" + "0010" + "0000");
  });

  it("without quita lo protegido de una zona ya marcada", () => {
    const mask = Uint8Array.from([255, 255, 255]);
    expect(marked(without(mask, Uint8Array.from([255, 0, 0])))).toBe("011");
  });

  it("en la mesa real del catálogo, a tolerancia 120 y pincel grande, nunca marca el fondo", async () => {
    const file = fileURLToPath(
      new URL("../../../../public/productos/mesa-parvulo-cuadrada/1.webp", import.meta.url),
    );
    const meta = await sharp(file).metadata();
    const size = workingSize(meta.width ?? 0, meta.height ?? 0);
    const { data } = await sharp(file)
      .resize(size.width, size.height)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const pixels = new Uint8ClampedArray(data);
    const background = detectBackground(pixels, size);
    // El fondo blanco ocupa la mayor parte de la foto.
    expect(coverage(background)).toBeGreaterThan(0.8);

    const seed = { x: Math.round(size.width * 0.52), y: Math.round(size.height * 0.3) };
    // Sin protección, con tolerancia 120 la varita se derrama a casi toda la foto.
    expect(coverage(magicWand(pixels, size, seed.x, seed.y, 120))).toBeGreaterThan(0.9);

    const region = grow(
      magicWand(pixels, size, seed.x, seed.y, 120, background),
      size,
      1,
      background,
    );
    const brushed = region.slice();
    // Un trazo grueso que cruza el borde de la cubierta hacia el fondo.
    brushStroke(brushed, size, { x: 100, y: 100 }, { x: 700, y: 300 }, 80, true, background);
    for (const mask of [region, brushed]) {
      expect(coverage(mask)).toBeLessThan(LARGE_ZONE);
      let onBackground = 0;
      for (let i = 0; i < mask.length; i += 1) {
        if (background[i] !== 0 && mask[i] !== 0) onBackground += 1;
      }
      expect(onBackground).toBe(0);
    }
    // Y sí marca la cubierta.
    expect(coverage(region)).toBeGreaterThan(0.02);
  });
});

describe("pointInPhoto", () => {
  const size = { width: 200, height: 100 };

  it("convierte la posición del puntero a píxeles de la foto", () => {
    const box = { left: 10, top: 20, width: 400, height: 200 };
    expect(pointInPhoto(box, size, 10, 20)).toEqual({ x: 0, y: 0 });
    expect(pointInPhoto(box, size, 210, 120)).toEqual({ x: 100, y: 50 });
  });

  it("descuenta el margen cuando la foto queda centrada en una caja más ancha", () => {
    // Caja 400 × 100: la foto se dibuja a 200 × 100 centrada (100 px de margen por lado).
    const box = { left: 0, top: 0, width: 400, height: 100 };
    expect(pointInPhoto(box, size, 100, 0)).toEqual({ x: 0, y: 0 });
    expect(pointInPhoto(box, size, 250, 50)).toEqual({ x: 150, y: 50 });
    expect(pointInPhoto(box, size, 50, 50)).toBeNull();
  });

  it("con clamp lleva al borde de la foto lo que cae fuera (el trazo sigue el borde)", () => {
    const box = { left: 0, top: 0, width: 200, height: 100 };
    expect(pointInPhoto(box, size, -30, 50, true)).toEqual({ x: 0, y: 50 });
    expect(pointInPhoto(box, size, 250, 120, true)).toEqual({ x: 199, y: 99 });
  });
});
