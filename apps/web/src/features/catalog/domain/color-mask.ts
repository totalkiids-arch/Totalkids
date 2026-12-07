/**
 * Zona de color de una foto de producto: la parte (p. ej. la cubierta de una
 * mesa) que la tienda pinta con el color de la variante elegida. El panel la
 * marca con una varita mágica (un clic selecciona la zona de color parecido) y
 * un pincel para retocar. Dominio puro: trabaja con arreglos de píxeles, sin
 * DOM, para poder probarlo.
 *
 * La máscara es un Uint8Array de ancho × alto: 255 = se pinta, 0 = no.
 */

import type { MaskSize } from "@/shared/lib/recolor";

// El recoloreado y el suavizado los usa también la tienda (ProductPhoto, en shared).
export { featherMask, parseHexColor, recolorLayer, type MaskSize } from "@/shared/lib/recolor";

/** Lado mayor con que se trabaja y se guarda la máscara (la foto se escala). */
export const MASK_MAX_SIDE = 1200;

/** Tolerancia de la varita por defecto (distancia de color, 0 a 255). */
export const DEFAULT_TOLERANCE = 40;

/** Sobre esta proporción marcada se pide confirmar: suele ser el fondo tomado por error. */
export const LARGE_ZONE = 0.6;

/**
 * Fondo de foto de catálogo: casi blanco y casi neutro. Una cubierta gris clara
 * (≈ 214, 206, 199) queda bien por debajo; el borde suavizado de la cubierta
 * también, así que se puede marcar.
 */
const BACKGROUND_MIN = 236;
const BACKGROUND_SPREAD = 18;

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
 * Ignora píxeles transparentes (fondo recortado) y los de `blocked` (el fondo
 * protegido): por ahí la zona no se derrama aunque la tolerancia sea alta.
 */
export function magicWand(
  pixels: Uint8ClampedArray,
  size: MaskSize,
  x: number,
  y: number,
  tolerance = DEFAULT_TOLERANCE,
  blocked: Uint8Array | null = null,
): Uint8Array {
  const { width, height } = size;
  const region = new Uint8Array(width * height);
  const sx = Math.floor(x);
  const sy = Math.floor(y);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return region;
  if (blocked && blocked[sy * width + sx] !== 0) return region;

  const seed = (sy * width + sx) * 4;
  const r0 = pixels[seed] ?? 0;
  const g0 = pixels[seed + 1] ?? 0;
  const b0 = pixels[seed + 2] ?? 0;
  const limit = tolerance * tolerance;

  const similar = (index: number) => {
    if (blocked && blocked[index] !== 0) return false;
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
export function grow(
  mask: Uint8Array,
  size: MaskSize,
  radius = 1,
  blocked: Uint8Array | null = null,
): Uint8Array {
  let current = mask;
  for (let step = 0; step < radius; step += 1) {
    const next = current.slice();
    for (let i = 0; i < current.length; i += 1) {
      if (current[i] !== 0 || (blocked && blocked[i] !== 0)) continue;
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
 * sin dejar huecos aunque el mouse se mueva rápido. Modifica `mask`. Al pintar
 * no toca los píxeles de `blocked` (el fondo protegido); borrar sí puede.
 */
export function brushStroke(
  mask: Uint8Array,
  size: MaskSize,
  from: { x: number; y: number },
  to: { x: number; y: number },
  radius: number,
  add: boolean,
  blocked: Uint8Array | null = null,
): void {
  const guard = add ? blocked : null;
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
        const index = y * size.width + x;
        if (dx * dx + dy * dy <= r2 && !(guard && guard[index] !== 0)) mask[index] = value;
      }
    }
  }
}

/**
 * Píxeles RGBA de la máscara para guardarla como PNG: blanco, con la máscara
 * como opacidad (255 donde se pinta; valores intermedios en un borde suavizado).
 */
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

/**
 * Fondo de la foto: los píxeles casi blancos (o transparentes) conectados a los
 * bordes. Devuelve una máscara con 255 en el fondo. Lo blanco encerrado dentro
 * del mueble no cuenta: no toca el borde de la foto.
 */
export function detectBackground(pixels: Uint8ClampedArray, size: MaskSize): Uint8Array {
  const { width, height } = size;
  const background = new Uint8Array(width * height);
  const isBackground = (index: number) => {
    const p = index * 4;
    if ((pixels[p + 3] ?? 0) < 16) return true;
    const r = pixels[p] ?? 0;
    const g = pixels[p + 1] ?? 0;
    const b = pixels[p + 2] ?? 0;
    const min = Math.min(r, g, b);
    return min >= BACKGROUND_MIN && Math.max(r, g, b) - min <= BACKGROUND_SPREAD;
  };
  const stack: number[] = [];
  const visit = (index: number) => {
    if (background[index] !== 0 || !isBackground(index)) return;
    background[index] = 255;
    stack.push(index);
  };
  for (let x = 0; x < width; x += 1) {
    visit(x);
    visit((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    visit(y * width);
    visit(y * width + width - 1);
  }
  while (stack.length > 0) {
    const index = stack.pop() as number;
    const x = index % width;
    if (x > 0) visit(index - 1);
    if (x < width - 1) visit(index + 1);
    if (index >= width) visit(index - width);
    if (index < width * (height - 1)) visit(index + width);
  }
  return background;
}

/** Quita de la máscara lo que cae en `blocked`. Devuelve una máscara nueva. */
export function without(mask: Uint8Array, blocked: Uint8Array): Uint8Array {
  const result = mask.slice();
  for (let i = 0; i < result.length; i += 1) if (blocked[i] !== 0) result[i] = 0;
  return result;
}

/**
 * Punto de la foto (en píxeles de trabajo) bajo el puntero, cuando la foto se
 * dibuja completa y centrada (object-contain) dentro de `box`. Null si el
 * puntero cae fuera de la foto; con `clamp` se lleva al borde más cercano (un
 * trazo del pincel que sale de la foto sigue por su borde).
 */
export function pointInPhoto(
  box: { left: number; top: number; width: number; height: number },
  size: MaskSize,
  clientX: number,
  clientY: number,
  clamp = false,
): { x: number; y: number } | null {
  const scale = Math.min(box.width / size.width, box.height / size.height);
  if (!(scale > 0)) return null;
  const offsetX = (box.width - size.width * scale) / 2;
  const offsetY = (box.height - size.height * scale) / 2;
  const x = (clientX - box.left - offsetX) / scale;
  const y = (clientY - box.top - offsetY) / scale;
  if (clamp) {
    return {
      x: Math.min(Math.max(x, 0), size.width - 1),
      y: Math.min(Math.max(y, 0), size.height - 1),
    };
  }
  if (x < 0 || y < 0 || x > size.width || y > size.height) return null;
  return { x, y };
}
