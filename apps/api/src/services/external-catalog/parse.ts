/**
 * Ayudas puras para leer fichas de producto de otros sitios: texto sin HTML,
 * medidas, nombres en mayúsculas y bloques de datos schema.org (JSON-LD).
 */

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  aacute: "á",
  eacute: "é",
  iacute: "í",
  oacute: "ó",
  uacute: "ú",
  ntilde: "ñ",
  Aacute: "Á",
  Eacute: "É",
  Iacute: "Í",
  Oacute: "Ó",
  Uacute: "Ú",
  Ntilde: "Ñ",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code.startsWith("#x") || code.startsWith("#X")) {
      return String.fromCodePoint(Number.parseInt(code.slice(2), 16));
    }
    if (code.startsWith("#")) return String.fromCodePoint(Number(code.slice(1)));
    return ENTITIES[code] ?? whole;
  });
}

/** HTML a texto plano, con un espacio donde había etiquetas de bloque. */
export function stripHtml(html: string): string {
  return decodeEntities(
    html
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr)>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
}

const DIMENSION_LABELS = [
  "alto",
  "altura",
  "ancho",
  "largo",
  "profundidad",
  "fondo",
  "diámetro",
  "diametro",
] as const;

/**
 * Medidas escritas como «ALTO: 50 CM ANCHO: 1.0 MTR …» (a veces sin espacios
 * entre una y otra) → «Alto 50 cm · Ancho 1.0 mtr · …». null si no hay.
 */
export function parseDimensions(text: string): string | null {
  const labels = DIMENSION_LABELS.join("|");
  const pattern = new RegExp(
    `(${labels})\\s*:\\s*([0-9][0-9.,]*\\s*(?:mtrs?|mts?|cms?|mm|m)?)`,
    "gi",
  );
  const parts: string[] = [];
  for (const match of text.matchAll(pattern)) {
    const label = (match[1] ?? "").toLowerCase();
    const value = (match[2] ?? "").trim().toLowerCase().replace(/\s+/g, " ");
    parts.push(`${label.charAt(0).toUpperCase()}${label.slice(1)} ${value}`);
  }
  return parts.length > 0 ? parts.join(" · ").slice(0, 200) : null;
}

/** «ARRIMO BAJO JUNJI» → «Arrimo bajo JUNJI». Si no está todo en mayúsculas, no se toca. */
export function sentenceCase(name: string): string {
  const clean = name.replace(/\s+/g, " ").trim();
  if (clean !== clean.toUpperCase()) return clean;
  const lower = clean.toLowerCase().replace(/\bjunji\b/g, "JUNJI");
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/** Pesos chilenos enteros desde "78200.0", "64990.00" o 78200. null si no es un precio. */
export function toClp(value: unknown): number | null {
  const number = typeof value === "number" ? value : Number.parseFloat(String(value ?? ""));
  return Number.isFinite(number) && number > 0 ? Math.round(number) : null;
}

type Json = Record<string, unknown>;

/** Los objetos schema.org de tipo Product de una página (incluso dentro de @graph). */
export function jsonLdProducts(html: string): Json[] {
  const found: Json[] = [];
  const visit = (node: unknown) => {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (!node || typeof node !== "object") return;
    const obj = node as Json;
    const type = obj["@type"];
    if (type === "Product" || (Array.isArray(type) && type.includes("Product"))) found.push(obj);
    if (obj["@graph"]) visit(obj["@graph"]);
  };
  for (const match of html.matchAll(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    try {
      visit(JSON.parse(match[1] ?? ""));
    } catch {
      // Un bloque mal formado no impide leer los demás.
    }
  }
  return found;
}

/** Primer texto de un campo que puede venir como texto, lista u objeto con `url`/`name`. */
export function firstString(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return firstString(value[0]);
  if (value && typeof value === "object") {
    const obj = value as Json;
    return firstString(obj.url ?? obj.name ?? obj["@id"]);
  }
  return null;
}
