/**
 * Búsqueda inteligente del catálogo (RF-02): qué textos cuentan como la misma
 * palabra. Puro, sin base de datos; el SQL vive en catalog.ts.
 *
 * - Sin tildes ni mayúsculas y como suena: z = s, v = b, sin h, ll = y
 *   (igual que tk_search_fold en PostgreSQL): "meza" encuentra "Mesa".
 * - Singular y plural: "sillas" busca "silla", "colchones" busca "colchon".
 * - Sinónimos: "cama" también busca "cuna"; "estante", "repisa" y "librero".
 * - Los errores de tipeo ("sila", "cunna") los resuelve PostgreSQL con pg_trgm,
 *   sobre el texto solo sin tildes: con ll = y, "sila" ya no se parece a "siya".
 */

/** Grupos de palabras que el comprador usa como equivalentes. Sin tildes, en singular. */
const SYNONYMS: readonly (readonly string[])[] = [
  ["cama", "cuna", "catre", "camarote"],
  ["estante", "estanteria", "repisa", "librero", "biblioteca"],
  ["escritorio", "mesa", "pupitre"],
  ["silla", "asiento", "banca", "banqueta"],
  ["mudador", "cambiador"],
  ["baul", "cajon", "organizador", "juguetero"],
  ["closet", "ropero", "armario", "locker", "casillero"],
  ["colchon", "colchoneta"],
  ["perchero", "colgador"],
  ["jardin", "junji", "parvulario", "parvulo"],
  ["bebe", "guagua", "lactante"],
];

/** Largo mínimo para tolerar errores de tipeo: con menos letras casi todo se parece. */
export const FUZZY_MIN_LENGTH = 4;

/** Cuánto debe parecerse la palabra a alguna del producto (pg_trgm word_similarity, 0 a 1). */
export const FUZZY_THRESHOLD = 0.5;

/** Igual que tk_search_normalize: sin tildes ni mayúsculas (para tolerar errores de tipeo). */
export function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Igual que tk_search_fold: sin tildes ni mayúsculas, ll = y, z = s, v = b, sin h. */
export function foldSearch(text: string): string {
  return normalizeSearch(text)
    .replaceAll("ll", "y")
    .replace(/z/g, "s")
    .replace(/v/g, "b")
    .replace(/h/g, "")
    .trim();
}

/** Raíz singular: "sillas" → "silla", "colchones" → "colchon", "mesa" → "mesa". */
export function singular(word: string): string {
  if (word.length > 4 && /[^aeiou]es$/.test(word)) return word.slice(0, -2);
  if (word.length > 4 && word.endsWith("s")) return word.slice(0, -1);
  return word;
}

const SYNONYM_INDEX = new Map<string, readonly string[]>(
  SYNONYMS.flatMap((group) => group.map((word) => [singular(foldSearch(word)), group] as const)),
);

/**
 * Textos que valen por la palabra escrita, sin tildes: su raíz singular y sus
 * sinónimos. Basta que el producto contenga uno (una raíz también encuentra el plural).
 */
export function searchTerms(word: string): string[] {
  const root = singular(foldSearch(word));
  if (!root) return [];
  const group = SYNONYM_INDEX.get(root) ?? [];
  return [...new Set([root, ...group.map((w) => singular(foldSearch(w)))])];
}

/** Patrón LIKE "contiene", con los comodines de lo escrito escapados. */
export function containsPattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}
