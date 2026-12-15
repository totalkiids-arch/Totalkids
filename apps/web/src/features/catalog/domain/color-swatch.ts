/**
 * Muestra de color para el selector de la ficha: el panel guarda el color como
 * texto ("Blanco", "Madera natural"), así que se traduce por palabra clave.
 * Dominio puro.
 */

/** Palabra clave (sin tildes, minúsculas) → color CSS. Las más específicas primero. */
const SWATCHES: readonly (readonly [string, string])[] = [
  ["madera natural", "#d9b27c"],
  ["madera oscura", "#7a4e2d"],
  ["roble", "#c69c6d"],
  ["nogal", "#7a4e2d"],
  ["pino", "#e3c194"],
  ["haya", "#e0b98a"],
  ["madera", "#c69c6d"],
  ["natural", "#d9b27c"],
  ["blanco", "#ffffff"],
  ["blanca", "#ffffff"],
  ["crema", "#f3e9d2"],
  ["beige", "#e8d8bc"],
  ["arena", "#dcc9a6"],
  ["gris", "#9aa1ab"],
  ["negro", "#1f2328"],
  ["negra", "#1f2328"],
  ["celeste", "#8ecdf0"],
  ["azul", "#2f5fb3"],
  ["turquesa", "#2bb5b0"],
  ["verde", "#4caf6a"],
  ["menta", "#a8e0c4"],
  ["amarillo", "#f5c63c"],
  ["amarilla", "#f5c63c"],
  ["naranjo", "#f08a3c"],
  ["naranja", "#f08a3c"],
  ["rojo", "#d8423a"],
  ["roja", "#d8423a"],
  ["rosado", "#f2a7c3"],
  ["rosada", "#f2a7c3"],
  ["rosa", "#f2a7c3"],
  ["fucsia", "#d6338a"],
  ["lila", "#b9a2e0"],
  ["morado", "#7b4fb0"],
  ["morada", "#7b4fb0"],
  ["cafe", "#7a4e2d"],
  ["chocolate", "#5c3a21"],
];

function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** Variantes de color por producto: como máximo 5 colores. */
export const MAX_COLOR_VARIANTS = 5;

const HEX = /^#[0-9a-f]{6}$/i;

/** Muestra del selector cuando el nombre no es un color conocido. */
export const DEFAULT_SWATCH = "#c8c8c8";

/** Valor inicial del selector de color de una variante. */
export function pickerColor(color: string, option: string): string {
  return swatchFor(color) ?? swatchFor(option) ?? DEFAULT_SWATCH;
}

/**
 * Color a guardar en la variante: el elegido en el selector, o null si es el
 * mismo que ya da su nombre (la tienda lo deduce de «Azul», «Madera natural»…).
 */
export function chosenColor(picked: string, option: string): string | null {
  const value = picked.trim().toLowerCase();
  if (!HEX.test(value)) return null;
  return value === (swatchFor(option) ?? DEFAULT_SWATCH) ? null : value;
}

/** Los 5 colores de la línea JUNJI, en el orden en que se ofrecen como variantes. */
export const JUNJI_COLORS = ["Azul", "Verde", "Rojo", "Amarillo", "Rosado"] as const;

/** Sufijo de SKU para un color ("Rosado" → "ROSADO"). */
export function colorSkuSuffix(color: string): string {
  return normalize(color)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toUpperCase();
}

/** Mismo color sin importar tildes, mayúsculas ni espacios. */
export function sameColor(a: string, b: string): boolean {
  return normalize(a) === normalize(b);
}

/**
 * "Opción" que menciona el color (Color, Colores, Terminación, «Tamaño y color»…):
 * sus variantes llevan muestra de color en la ficha.
 */
export function isColorOption(optionName: string | null): boolean {
  if (!optionName) return false;
  return normalize(optionName)
    .split(/[^a-z]+/)
    .some((word) => /^(color|colores|terminacion|terminaciones|acabado|acabados)$/.test(word));
}

/** Color CSS para el nombre ("Madera natural" → "#d9b27c"); null si no se reconoce. */
export function swatchFor(name: string | null): string | null {
  if (!name) return null;
  // Color elegido en el panel con el selector: ya es un CSS válido.
  if (HEX.test(name.trim())) return name.trim().toLowerCase();
  const text = normalize(name);
  const words = new Set(text.split(/[^a-z]+/));
  for (const [key, css] of SWATCHES) {
    if (key.includes(" ") ? text.includes(key) : words.has(key)) return css;
  }
  return null;
}
