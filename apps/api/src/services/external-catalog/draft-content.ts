/**
 * Lo que el borrador toma de un mueble externo, y la regla que impide publicar
 * su texto. Puro (sin base de datos) para poder probarlo y para que lo use
 * también la publicación de productos sin depender de draft.ts.
 */

/** Texto provisional de la descripción: el producto no se publica mientras siga así. */
export const DRAFT_DESCRIPTION =
  "Borrador creado desde el catálogo externo. Antes de publicar, escribe una descripción propia y agrega fotos de Total Kids: el texto y las fotos del otro fabricante no se pueden usar.";

/** ¿Sigue el texto provisional? (también el de borradores creados con una versión anterior). */
export function isDraftDescription(description: string): boolean {
  return description.trim().startsWith("Borrador creado desde el catálogo externo");
}

export const MAX_DRAFT_VARIANTS = 10;

const COLOR_LABEL = /^(colou?r(es)?|terminaci[oó]n|acabado)$/i;
const SIZE_LABEL = /^(tama[ñn]os?|medidas?|tallas?|dimensiones|plazas?)$/i;

export interface DraftOptions {
  /** «Color» o «Tamaño»; null si el mueble no trae opciones. */
  optionName: string | null;
  /** Una opción por variante, en el orden del sitio. */
  values: { label: string; color: string | null; size: string | null }[];
}

/**
 * Variantes a partir de los detalles del sitio: si trae colores (o, si no,
 * tamaños) con dos o más valores, una variante por valor. Prefiere el color,
 * porque es lo que la ficha puede pintar con la zona de color.
 */
export function draftOptions(details: readonly { label: string; value: string }[]): DraftOptions {
  const pick =
    details.find((d) => COLOR_LABEL.test(d.label.trim())) ??
    details.find((d) => SIZE_LABEL.test(d.label.trim()));
  if (!pick) return { optionName: null, values: [] };
  const isColor = COLOR_LABEL.test(pick.label.trim());
  const seen = new Set<string>();
  const values = pick.value
    .split(/\s*[,/|]\s*/)
    .map((v) => v.trim())
    .filter((v) => {
      const key = v.toLowerCase();
      if (v === "" || v.length > 80 || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, MAX_DRAFT_VARIANTS)
    .map((v) => {
      const label = v.charAt(0).toUpperCase() + v.slice(1);
      return { label, color: isColor ? label : null, size: isColor ? null : label };
    });
  if (values.length < 2) return { optionName: null, values: [] };
  return { optionName: isColor ? "Color" : "Tamaño", values };
}

/** «TIEMPO DE FABRICACIÓN: 20 a 25 DÍAS HÁBILES» → «20 a 25 días hábiles». null si no hay. */
export function draftLeadTime(description: string | null): string | null {
  const match =
    /tiempo de (?:fabricaci[oó]n|elaboraci[oó]n|entrega|producci[oó]n)\s*:?\s*([^\n.]{3,60})/i.exec(
      description ?? "",
    );
  const value = match?.[1]?.replace(/\s+/g, " ").trim().toLowerCase();
  return value ? value.slice(0, 60) : null;
}

const words = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .match(/[a-z0-9ñ]+/g) ?? [];

/** Secuencias de 6 palabras seguidas del texto. */
function shingles(text: string, size = 6): Set<string> {
  const list = words(text);
  const result = new Set<string>();
  for (let i = 0; i + size <= list.length; i += 1) result.add(list.slice(i, i + size).join(" "));
  return result;
}

/**
 * Qué parte de la descripción propia está copiada del original (0 a 1): la
 * proporción de sus secuencias de 6 palabras que también aparecen en el texto
 * del otro sitio. Reordenar o cambiar alguna palabra suelta no baja mucho la
 * cifra; reescribir con palabras propias sí.
 */
export function copiedShare(own: string, original: string | null): number {
  if (!original) return 0;
  const mine = shingles(own);
  if (mine.size === 0) return 0;
  const theirs = shingles(original);
  let copied = 0;
  for (const s of mine) if (theirs.has(s)) copied += 1;
  return copied / mine.size;
}

/** Desde esta proporción, la descripción se considera copiada y no se publica. */
export const COPIED_LIMIT = 0.3;
