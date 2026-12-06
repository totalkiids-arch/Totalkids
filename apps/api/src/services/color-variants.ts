/**
 * Variantes de color de los muebles de melamina (Blanco, Azul, Verde, Amarillo).
 * Planifica qué hay que cambiar en un producto para que se elija por color, sin
 * tocar la base: el script `colors:apply` lee, planifica y aplica. Volver a
 * planificar sobre el resultado no cambia nada (idempotente).
 */

/** Colores de la melamina, en el orden del selector. El primero es la variante existente. */
export const MELAMINE_COLORS = [
  { label: "Blanco", suffix: null },
  { label: "Azul", suffix: "AZUL" },
  { label: "Verde", suffix: "VERDE" },
  { label: "Amarillo", suffix: "AMARILLO" },
] as const;

export const COLOR_OPTION_NAME = "Color";

export type ColorAction = "creado" | "actualizado" | "ya estaba" | "saltado";

export interface ColorVariantRow {
  id: string;
  sku: string;
  optionLabel: string | null;
  color: string | null;
  price: number | null;
  compareAtPrice: number | null;
  sortOrder: number;
}

export interface ColorProductRow {
  name: string;
  optionName: string | null;
  variants: readonly ColorVariantRow[];
}

export interface ColorVariantCreate {
  sku: string;
  optionLabel: string;
  color: string;
  price: number | null;
  compareAtPrice: number | null;
  stockPhysical: 0;
  sortOrder: number;
}

export interface ColorPlan {
  action: ColorAction;
  reason: string;
  /** Poner optionName = "Color" (no estaba). */
  setOptionName: boolean;
  /** Variantes existentes a renombrar al color (mismo id, SKU, precio y stock). */
  updates: { id: string; optionLabel: string; color: string }[];
  creates: ColorVariantCreate[];
}

export function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function colorOf(variant: ColorVariantRow): string | null {
  const text = normalizeText(variant.optionLabel ?? variant.color ?? "");
  return MELAMINE_COLORS.find((c) => normalizeText(c.label) === text)?.label ?? null;
}

function isColorOptionName(optionName: string | null): boolean {
  return optionName !== null && normalizeText(optionName) === "color";
}

function skip(reason: string): ColorPlan {
  return { action: "saltado", reason, setOptionName: false, updates: [], creates: [] };
}

/** SKUs que se crearían para el producto (los que faltan). */
export function newSkus(plan: ColorPlan): string[] {
  return plan.creates.map((c) => c.sku);
}

/**
 * Qué cambiar para que el producto tenga Blanco, Azul, Verde y Amarillo.
 * `takenSkus`: SKUs que ya usan otros productos (el SKU es único en la base).
 */
export function planColorVariants(
  product: ColorProductRow,
  takenSkus: ReadonlySet<string>,
): ColorPlan {
  if (product.optionName !== null && !isColorOptionName(product.optionName)) {
    return skip(`se elige por «${product.optionName}», no por color`);
  }
  if (product.variants.length === 0) return skip("no tiene variantes");

  const others = product.variants.filter((v) => colorOf(v) === null);
  const white = product.variants.filter((v) => colorOf(v) === "Blanco");
  if (others.length > 1) return skip(`tiene ${String(others.length)} variantes con otra opción`);
  const base = white[0] ?? others[0];
  if (!base || white.length + others.length !== 1) {
    return skip("no se distingue una variante base única (Blanco o sin color)");
  }
  const baseSku = base.sku;

  const updates: ColorPlan["updates"] = [];
  if (base.optionLabel !== "Blanco" || base.color !== "Blanco") {
    updates.push({ id: base.id, optionLabel: "Blanco", color: "Blanco" });
  }

  const creates: ColorVariantCreate[] = [];
  let sortOrder = Math.max(...product.variants.map((v) => v.sortOrder));
  for (const { label, suffix } of MELAMINE_COLORS) {
    if (suffix === null) continue;
    const sku = `${baseSku}-${suffix}`;
    const byColor = product.variants.find((v) => colorOf(v) === label);
    const bySku = product.variants.find((v) => v.sku === sku);
    const existing = byColor ?? bySku;
    if (existing) {
      if (existing.optionLabel !== label || existing.color !== label) {
        updates.push({ id: existing.id, optionLabel: label, color: label });
      }
      continue;
    }
    if (takenSkus.has(sku)) return skip(`el SKU ${sku} ya existe en otro producto`);
    sortOrder += 1;
    creates.push({
      sku,
      optionLabel: label,
      color: label,
      price: base.price,
      compareAtPrice: base.compareAtPrice,
      stockPhysical: 0,
      sortOrder,
    });
  }

  const setOptionName = product.optionName !== COLOR_OPTION_NAME;
  const changed = setOptionName || updates.length > 0 || creates.length > 0;
  const hadColors = isColorOptionName(product.optionName) || product.variants.length > 1;
  if (!changed) {
    return {
      action: "ya estaba",
      reason: "Blanco, Azul, Verde y Amarillo ya existen",
      setOptionName,
      updates,
      creates,
    };
  }
  const created = creates.map((c) => c.optionLabel);
  const reason =
    created.length > 0
      ? `se agregan ${created.join(", ")}` + (hadColors ? "" : `; ${baseSku} pasa a Blanco`)
      : "se completan los nombres de color";
  return { action: hadColors ? "actualizado" : "creado", reason, setOptionName, updates, creates };
}

/** Productos de melamina que se venden en colores: nombre (como en la tienda) y slug. */
export const COLOR_PRODUCTS: readonly { name: string; slug: string }[] = [
  { name: "Mesa párvulo cuadrada", slug: "mesa-parvulo-cuadrada" },
  { name: "Mesa párvulo JUNJI", slug: "mesa-parvulo-junji" },
  { name: "Mesa sala cuna JUNJI", slug: "mesa-sala-cuna-junji" },
  { name: "Mesa circular JUNJI", slug: "mesa-circular-junji" },
  { name: "Mesa inclusión JUNJI", slug: "mesa-inclusion-junji" },
  { name: "Mesa doble escotadura", slug: "mesa-doble-escotadura" },
  { name: "Set mesa y silla con escotadura", slug: "set-mesa-y-silla-con-escotadura" },
  { name: "Estante modular N° 5", slug: "estante-modular-n-5" },
  { name: "Estante modular N° 6", slug: "estante-modular-n6" },
  { name: "Estante modular JUNJI 7 espacios", slug: "estante-modular-junji-7-espacios" },
  { name: "Estante escolar bajo JUNJI", slug: "estante-escolar-bajo-junji" },
  { name: "Estante organizador 20 espacios", slug: "estante-organizador-20-espacios" },
  { name: "Estante multifuncional AC", slug: "estante-multifuncional-ac" },
  { name: "Estantería organizadora Integra", slug: "estanteria-organizadora-integra" },
  { name: "Locker 9 espacios JUNJI", slug: "locker-9-espacios-junji" },
  { name: "Arrimo bajo JUNJI 4 espacios", slug: "arrimo-bajo-junji-4-espacios" },
  { name: "Repisa radio JUNJI", slug: "repisa-radio-junji" },
  { name: "Perchero aula JUNJI", slug: "perchero-aula-junji" },
  { name: "Librero sala cuna y nivel medio", slug: "librero-sala-cuna-y-nivel-medio" },
  { name: "Librero Montessori", slug: "librero-montesori" },
  { name: "Escritorio docente (1.200 mm) JUNJI", slug: "escritorio-adulto-1-200-mm-junji" },
  { name: "Estante 1 puerta docente JUNJI", slug: "estante-1-puerta-docente-junji" },
  { name: "Cajonera docente JUNJI", slug: "cajonera-docente-junji" },
];

/** Busca el producto por slug y, si no, por nombre normalizado (sin tildes ni puntuación). */
export function findTarget<T extends { slug: string; name: string }>(
  target: { name: string; slug: string },
  products: readonly T[],
): T | null {
  const bySlug = products.find((p) => p.slug === target.slug);
  if (bySlug) return bySlug;
  const name = normalizeText(target.name);
  return products.find((p) => normalizeText(p.name) === name) ?? null;
}
