import type { AdminNavItem, AdminQuickAction } from "@/shared/config/routes";

/** Un resultado del buscador «Ir a…» del panel. */
export interface AdminSearchTarget {
  id: string;
  kind: "section" | "action" | "data";
  label: string;
  href: string;
  keywords: readonly string[];
}

/** Minúsculas y sin tildes: «Categoría» y «categoria» son lo mismo. */
const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

const words = (text: string) =>
  fold(text)
    .split(/[^a-z0-9-]+/)
    .filter(Boolean);

/** Secciones visibles para el rol y las acciones de esas secciones. */
export function buildSearchTargets(
  items: readonly Pick<AdminNavItem, "href" | "label" | "section" | "keywords">[],
  actions: readonly AdminQuickAction[],
): AdminSearchTarget[] {
  const allowed = new Set(items.map((i) => i.section));
  return [
    ...items.map((i): AdminSearchTarget => ({
      id: `seccion-${i.section}`,
      kind: "section",
      label: i.label,
      href: i.href,
      keywords: i.keywords,
    })),
    ...actions
      .filter((a) => allowed.has(a.section))
      .map((a, n): AdminSearchTarget => ({
        id: `accion-${n}`,
        kind: "action",
        label: a.label,
        href: a.href,
        keywords: a.keywords,
      })),
  ];
}

/** ¿Cada palabra buscada empieza alguna palabra del texto? */
function matches(queryWords: readonly string[], text: string): boolean {
  const target = words(text);
  return queryWords.every((q) => target.some((w) => w.startsWith(q)));
}

/** Listados que ya filtran por texto con el parámetro `q`. */
const DATA_SEARCHES = [
  { section: "pedidos", label: "pedidos", href: "/admin/pedidos" },
  { section: "productos", label: "productos", href: "/admin/productos" },
] as const;

/**
 * Resultados: primero lo que coincide por nombre, luego por sinónimo, y al
 * final «Buscar … en pedidos/productos» si el rol ve esas secciones.
 */
export function searchAdmin(
  query: string,
  targets: readonly AdminSearchTarget[],
  allowedSections: readonly string[],
): AdminSearchTarget[] {
  const text = query.trim();
  const queryWords = words(text);
  if (queryWords.length === 0) return [];
  const byName = targets.filter((t) => matches(queryWords, t.label));
  const byKeyword = targets.filter(
    (t) => !byName.includes(t) && t.keywords.some((k) => matches(queryWords, k)),
  );
  const data = DATA_SEARCHES.filter((d) => allowedSections.includes(d.section)).map(
    (d): AdminSearchTarget => ({
      id: `buscar-${d.section}`,
      kind: "data",
      label: `Buscar «${text}» en ${d.label}`,
      href: `${d.href}?q=${encodeURIComponent(text)}`,
      keywords: [],
    }),
  );
  return [...byName, ...byKeyword, ...data];
}

/** Grupos que se ven abiertos: todos menos los cerrados, y siempre el de la página actual. */
export function openGroups(
  groups: readonly string[],
  closed: readonly string[],
  activeGroup: string | null,
): string[] {
  return groups.filter((g) => g === activeGroup || !closed.includes(g));
}

/** Grupos cerrados guardados en el navegador; cualquier valor raro = ninguno. */
export function parseClosedGroups(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}
