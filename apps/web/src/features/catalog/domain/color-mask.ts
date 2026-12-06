/**
 * Zona de color de una foto de producto: la parte (p. ej. la cubierta de una
 * mesa) que la tienda pinta con el color de la variante elegida. El panel la
 * marca con una varita mágica (un clic selecciona la zona de color parecido) y
 * un pincel para retocar. Dominio puro: trabaja con arreglos de píxeles, sin
 * DOM, para poder probarlo.
 *
 * La máscara es un Uint8Array de ancho × alto: 255 = se pinta, 0 = no.
 */

export interface MaskSize {
  width: number;
  height: number;
}

/** Lado mayor con que se trabaja y se guarda la máscara (la foto se escala). */
export const MASK_MAX_SIDE = 1200;

/** Tolerancia de la varita por defecto (distancia de color, 0 a 255). */
export const DEFAULT_TOLERANCE = 40;

/** Tamaño de trabajo: la foto escalada para que su lado mayor no pase de `max`. */
export function workingSize(width: number, height: number, max = MASK_MAX_SIDE): MaskSize {
  const scale = Math.min(1, max / Math.max(width, height, 1));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Varita mágica: los píxeles conectados (arriba, abajo, izquierda y derecha) al
 * punto (x, y) cuyo color se parece al de ese punto. `pixels` es RGBA (como
 * ImageData.data). Devuelve una máscara nueva con 255 en la zona encontrada.
 * Ignora píxeles transparentes (fondo recortado).
 */
export function magicWand(
  pixels: Uint8ClampedArray,
  size: MaskSize,
  x: number,
  y: number,
  tolerance = DEFAULT_TOLERANCE,
): Uint8Array {
  const { width, height } = size;
  const region = new Uint8Array(width * height);
  const sx = Math.floor(x);
  const sy = Math.floor(y);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return region;

  const seed = (sy * width + sx) * 4;
  const r0 = pixels[seed] ?? 0;
  const g0 = pixels[seed + 1] ?? 0;
  const b0 = pixels[seed + 2] ?? 0;
  const limit = tolerance * tolerance;

  const similar = (index: number) => {
    const p = index * 4;
    if ((pixels[p + 3] ?? 0) < 16) return false;
    const dr = (pixels[p] ?? 0) - r0;
    const dg = (pixels[p + 1] ?? 0) - g0;
    const db = (pixels[p + 2] ?? 0) - b0;
    return dr * dr + dg * dg + db * db <= limit;
  };

  const stack = [sy * width + sx];
  region[sy * width + sx] = 255;
  while (stack.length > 0) {
    const index = stack.pop() as number;
    const px = index % width;
    const neighbors = [
      px > 0 ? index - 1 : -1,
      px < width - 1 ? index + 1 : -1,
      index >= width ? index - width : -1,
      index < width * (height - 1) ? index + width : -1,
    ];
    for (const next of neighbors) {
      if (next < 0 || region[next] !== 0 || !similar(next)) continue;
      region[next] = 255;
      stack.push(next);
    }
  }
  return region;
}

/**
 * Ensancha la zona `radius` píxeles. La varita deja fuera el borde suavizado de
 * la cubierta (mezcla de su color con el del canto); ensancharla un poco evita
 * un halo sin pintar alrededor.
 */
export function grow(mask: Uint8Array, size: MaskSize, radius = 1): Uint8Array {
  let current = mask;
  for (let step = 0; step < radius; step += 1) {
    const next = current.slice();
    for (let i = 0; i < current.length; i += 1) {
      if (current[i] !== 0) continue;
      const x = i % size.width;
      if (
        (x > 0 && current[i - 1] !== 0) ||
        (x < size.width - 1 && current[i + 1] !== 0) ||
        (i >= size.width && current[i - size.width] !== 0) ||
        (i < current.length - size.width && current[i + size.width] !== 0)
      ) {
        next[i] = 255;
      }
    }
    current = next;
  }
  return current;
}

/** Suma (`add`) o resta una zona a la máscara. Devuelve una máscara nueva. */
export function combine(mask: Uint8Array, region: Uint8Array, add: boolean): Uint8Array {
  const result = mask.slice();
  for (let i = 0; i < result.length; i += 1) {
    if (region[i] !== 0) result[i] = add ? 255 : 0;
  }
  return result;
}

/**
 * Pincel: pinta (o borra) un trazo redondo de radio `radius` entre dos puntos,
 * sin dejar huecos aunque el mouse se mueva rápido. Modifica `mask`.
 */
export function brushStroke(
  mask: Uint8Array,
  size: MaskSize,
  from: { x: number; y: number },
  to: { x: number; y: number },
  radius: number,
  add: boolean,
): void {
  const value = add ? 255 : 0;
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(1, Math.ceil(distance / Math.max(1, radius / 2)));
  const r2 = radius * radius;
  for (let s = 0; s <= steps; s += 1) {
    const cx = from.x + ((to.x - from.x) * s) / steps;
    const cy = from.y + ((to.y - from.y) * s) / steps;
    const minX = Math.max(0, Math.floor(cx - radius));
    const maxX = Math.min(size.width - 1, Math.ceil(cx + radius));
    const minY = Math.max(0, Math.floor(cy - radius));
    const maxY = Math.min(size.height - 1, Math.ceil(cy + radius));
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r2) mask[y * size.width + x] = value;
      }
    }
  }
}

/** Píxeles RGBA de la máscara para guardarla como PNG: blanco opaco donde se pinta. */
export function maskToRgba(mask: Uint8Array): Uint8ClampedArray<ArrayBuffer> {
  const rgba = new Uint8ClampedArray(mask.length * 4);
  for (let i = 0; i < mask.length; i += 1) {
    rgba[i * 4] = 255;
    rgba[i * 4 + 1] = 255;
    rgba[i * 4 + 2] = 255;
    rgba[i * 4 + 3] = mask[i] ?? 0;
  }
  return rgba;
}

/** Máscara a partir de una imagen RGBA guardada (su transparencia). */
export function maskFromRgba(rgba: Uint8ClampedArray): Uint8Array {
  const mask = new Uint8Array(rgba.length / 4);
  for (let i = 0; i < mask.length; i += 1) mask[i] = (rgba[i * 4 + 3] ?? 0) >= 128 ? 255 : 0;
  return mask;
}

/** Proporción marcada (0 a 1), para avisar si la zona quedó vacía o casi toda la foto. */
export function coverage(mask: Uint8Array): number {
  if (mask.length === 0) return 0;
  let marked = 0;
  for (const value of mask) if (value !== 0) marked += 1;
  return marked / mask.length;
}
