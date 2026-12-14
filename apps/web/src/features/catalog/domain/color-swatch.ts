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
  const text = normalize(name);
  const words = new Set(text.split(/[^a-z]+/));
  for (const [key, css] of SWATCHES) {
    if (key.includes(" ") ? text.includes(key) : words.has(key)) return css;
  }
  return null;
}
