/**
 * Recoloreado de una zona de foto (p. ej. la cubierta de una mesa) con el color
 * de la variante elegida. Lo usan la ficha de la tienda (ProductPhoto) y el
 * editor del panel, para que la vista previa sea igual a lo publicado. Puro:
 * trabaja con arreglos de píxeles, sin DOM.
 */

export interface MaskSize {
  width: number;
  height: number;
}

/**
 * Suaviza el borde de la máscara (promedio en un cuadrado de lado 2·radius+1),
 * para que el color no quede dentado. Devuelve opacidades de 0 a 255.
 */
export function featherMask(mask: Uint8Array, size: MaskSize, radius = 1): Uint8Array {
  if (radius <= 0) return mask.slice();
  const { width, height } = size;
  const horizontal = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let sum = 0;
      let count = 0;
      for (let k = Math.max(0, x - radius); k <= Math.min(width - 1, x + radius); k += 1) {
        sum += mask[y * width + k] ?? 0;
        count += 1;
      }
      horizontal[y * width + x] = sum / count;
    }
  }
  const result = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let sum = 0;
      let count = 0;
      for (let k = Math.max(0, y - radius); k <= Math.min(height - 1, y + radius); k += 1) {
        sum += horizontal[k * width + x] ?? 0;
        count += 1;
      }
      result[y * width + x] = Math.round(sum / count);
    }
  }
  return result;
}

/** "#2f5fb3" (o "#fff") → [r, g, b]; null si no es un color hexadecimal. */
export function parseHexColor(hex: string): [number, number, number] | null {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!match?.[1]) return null;
  const digits = match[1].length === 3 ? [...match[1]].map((d) => d + d).join("") : match[1];
  return [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16)) as [number, number, number];
}

/** Luminancia relativa aproximada (0 a 1) de un color sRGB. */
function luminance(r: number, g: number, b: number): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/**
 * Recoloreado de la zona: capa RGBA para poner sobre la foto. Cada píxel toma
 * el color elegido, más oscuro o más claro según cuánto se aparta su luz de la
 * luz media de la zona: así la cubierta conserva sombras y reflejos, sin el
 * tono sucio de multiplicar. La opacidad de la capa es la de la máscara
 * (suavizada en el borde); fuera de la zona la capa es transparente.
 */
export function recolorLayer(
  pixels: Uint8ClampedArray,
  alpha: Uint8Array,
  color: readonly [number, number, number],
): Uint8ClampedArray<ArrayBuffer> {
  const layer = new Uint8ClampedArray(alpha.length * 4);
  let weighted = 0;
  let total = 0;
  for (let i = 0; i < alpha.length; i += 1) {
    const a = alpha[i] ?? 0;
    if (a === 0) continue;
    const p = i * 4;
    weighted += a * luminance(pixels[p] ?? 0, pixels[p + 1] ?? 0, pixels[p + 2] ?? 0);
    total += a;
  }
  if (total === 0) return layer;
  const mean = Math.max(weighted / total, 0.05);
  for (let i = 0; i < alpha.length; i += 1) {
    const a = alpha[i] ?? 0;
    if (a === 0) continue;
    const p = i * 4;
    const ratio = luminance(pixels[p] ?? 0, pixels[p + 1] ?? 0, pixels[p + 2] ?? 0) / mean;
    for (let c = 0; c < 3; c += 1) {
      const base = color[c] ?? 0;
      // Más oscuro que la media: sombra proporcional. Más claro: se acerca al blanco.
      layer[p + c] = ratio <= 1 ? base * ratio : base + (255 - base) * Math.min(1, ratio - 1);
    }
    layer[p + 3] = a;
  }
  return layer;
}
