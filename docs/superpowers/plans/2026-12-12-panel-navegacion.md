# Panel: menú por tareas, grupos plegables y buscador «Ir a…» — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que la persona que opera el panel encuentre cualquier sección o acción en un vistazo o con unas pocas teclas, sin perder funciones.

**Architecture:** Los datos del menú (grupos, sinónimos, acciones rápidas) viven en `shared/config/routes.ts`. La lógica pura (coincidencia del buscador y qué grupos se ven abiertos) va en `shared/lib/admin-nav-search.ts`, probada sin DOM. `AdminShell` (servidor) arma los destinos del buscador ya filtrados por rol y se los pasa a `AdminFrame` (cliente), que pinta los grupos plegables y el componente `AdminQuickSearch`.

**Tech Stack:** Next.js (App Router, typed routes), React 19, TypeScript, Tailwind v4, Vitest (entorno node).

**Spec:** `docs/superpowers/specs/2026-12-12-panel-navegacion-design.md`

## Global Constraints

- Las 20 secciones conservan `href`, `section` y permisos; nada se elimina.
- Orden de grupos: `["Ventas", "Catálogo", "Tienda online", "Configuración", "Informes"]`.
- Grupos cerrados en `localStorage`, clave `tk-panel-grupos-cerrados`; nada va al servidor.
- Atajo: `Ctrl+K` / `Cmd+K`.
- Textos en español de Chile, como el resto del panel.
- Comandos desde `apps/web`: `npx vitest run <ruta>`, `npx tsc --noEmit -p .`, `npx eslint <ruta>`, `npx prettier --write <ruta>`.

---

### Task 1: Datos del menú — grupos nuevos, sinónimos y acciones rápidas

**Files:**
- Modify: `apps/web/src/shared/config/routes.ts` (bloque `ADMIN_NAV_GROUPS` … `adminNav`)
- Test: `apps/web/src/shared/config/routes.test.ts`

**Interfaces:**
- Produces: `ADMIN_NAV_GROUPS` (5 grupos), `AdminNavItem.keywords: readonly string[]`, `AdminQuickAction { label: string; href: Route; section: string; keywords: readonly string[] }`, `adminQuickActions: readonly AdminQuickAction[]`.

- [ ] **Step 1: Pruebas que fallan.** En `routes.test.ts`, reemplazar los describe «adminNav» y «Compras en línea» por:

```ts
describe("adminNav", () => {
  it("agrupa las 20 secciones por tareas, en orden", () => {
    expect(ADMIN_NAV_GROUPS).toEqual(["Ventas", "Catálogo", "Tienda online", "Configuración", "Informes"]);
    expect(adminNav).toHaveLength(20);
    const byGroup = (group: string) => adminNav.filter((i) => i.group === group).map((i) => i.section);
    expect(byGroup("Ventas")).toEqual(["resumen", "pedidos", "pagos", "solicitudes"]);
    expect(byGroup("Catálogo")).toEqual(["productos", "categorias", "inventario", "catalogo-externo"]);
    expect(byGroup("Tienda online")).toEqual(["banners", "trabajos", "cupones", "apariencia"]);
    expect(byGroup("Configuración")).toEqual(["despacho", "compras", "usuarios"]);
    expect(byGroup("Informes")).toEqual(["reportes", "monitoreo", "correos", "suscriptores", "actividad"]);
  });

  it("conserva rutas y secciones", () => {
    expect(adminNav.find((i) => i.section === "trabajos")?.href).toBe("/admin/trabajos");
    expect(adminNav.find((i) => i.section === "compras")?.href).toBe("/admin/compras");
    expect(new Set(adminNav.map((i) => i.href)).size).toBe(20);
  });

  it("cada sección tiene sinónimos para el buscador", () => {
    for (const item of adminNav) expect(item.keywords.length).toBeGreaterThan(0);
  });
});

describe("adminQuickActions", () => {
  it("cada acción pertenece a una sección del menú", () => {
    const sections = new Set(adminNav.map((i) => i.section));
    for (const action of adminQuickActions) {
      expect(sections.has(action.section)).toBe(true);
      expect(action.href.startsWith("/admin")).toBe(true);
    }
    expect(adminQuickActions.map((a) => a.label)).toContain("Nuevo producto");
  });
});
```

Agregar `adminQuickActions` al import de `./routes`.

- [ ] **Step 2: Correr y ver que falla.** `npx vitest run src/shared/config/routes.test.ts` → FAIL (grupos viejos, `keywords` y `adminQuickActions` no existen).

- [ ] **Step 3: Implementar.** En `routes.ts`:

```ts
/** Grupos del menú lateral del panel, ordenados por el trabajo del día. */
export const ADMIN_NAV_GROUPS = ["Ventas", "Catálogo", "Tienda online", "Configuración", "Informes"] as const;
```

`AdminNavItem` suma `/** Sinónimos para el buscador «Ir a…». */ keywords: readonly string[];` y `adminNav` queda (mismos `href`, `icon`, `section`):

| section | group | keywords |
|---|---|---|
| resumen | Ventas | inicio, panel, dashboard, hoy |
| pedidos | Ventas | ventas, órdenes, compras de clientes, despachar |
| pagos | Ventas | flow, conciliación, cobros, reembolsos |
| solicitudes | Ventas | cotización, garantía, servicios, instituciones |
| productos | Catálogo | catálogo, fotos, precios, muebles |
| categorias | Catálogo | colores, menú de la tienda |
| inventario | Catálogo | stock, existencias, bodega |
| catalogo-externo | Catálogo | importar, proveedores, junji |
| banners | Tienda online | anuncios, portada, avisos |
| trabajos | Tienda online | entregas, fotos de clientes, galería |
| cupones | Tienda online | descuentos, códigos, promociones |
| apariencia | Tienda online | tema, plantilla, navidad, colores de la tienda |
| despacho | Configuración | envío, retiro, comunas, tarifas |
| compras | Configuración | pausar, reanudar, vacaciones, carrito |
| usuarios | Configuración | roles, permisos, cuentas, equipo |
| reportes | Informes | exportar, ventas del mes, excel, csv |
| monitoreo | Informes | visitas, tráfico, estadísticas |
| correos | Informes | emails, envíos, brevo |
| suscriptores | Informes | newsletter, boletín |
| actividad | Informes | historial, auditoría, cambios |

Y debajo de `adminNav`:

```ts
/** Acción directa del buscador: lleva a un formulario o a una tarea concreta. */
export interface AdminQuickAction {
  label: string;
  href: Route;
  /** Sección que debe poder ver el rol para ofrecer la acción. */
  section: string;
  keywords: readonly string[];
}

export const adminQuickActions: readonly AdminQuickAction[] = [
  { label: "Nuevo producto", href: "/admin/productos/nuevo" as Route, section: "productos", keywords: ["crear producto", "agregar producto", "subir producto"] },
  { label: "Nueva categoría", href: "/admin/categorias#editor" as Route, section: "categorias", keywords: ["crear categoría", "agregar categoría"] },
  { label: "Nuevo cupón", href: "/admin/cupones#editor" as Route, section: "cupones", keywords: ["crear cupón", "descuento"] },
  { label: "Nuevo banner", href: "/admin/banners#editor" as Route, section: "banners", keywords: ["crear banner", "anuncio"] },
  { label: "Nuevo trabajo realizado", href: "/admin/trabajos/nuevo" as Route, section: "trabajos", keywords: ["subir fotos", "entrega"] },
  { label: "Nuevo usuario", href: "/admin/usuarios#editor" as Route, section: "usuarios", keywords: ["crear usuario", "invitar"] },
  { label: "Nueva zona de despacho", href: "/admin/despacho#editor" as Route, section: "despacho", keywords: ["comuna", "tarifa de envío"] },
  { label: "Pausar o reanudar compras", href: "/admin/compras" as Route, section: "compras", keywords: ["cerrar tienda", "vacaciones"] },
  { label: "Ajustar stock", href: "/admin/inventario" as Route, section: "inventario", keywords: ["inventario", "existencias"] },
  { label: "Exportar ventas", href: "/admin/reportes" as Route, section: "reportes", keywords: ["descargar", "excel", "csv"] },
];
```

- [ ] **Step 4: Correr pruebas, tipos y formato.** `npx prettier --write src/shared/config && npx vitest run src/shared/config && npx tsc --noEmit -p .` → PASS. Si `users-screen.tsx` o `admin-shell.tsx` fallan por tipos, no deberían: solo leen `section`, `label`, `group`.

- [ ] **Step 5: Commit.** `git add apps/web/src/shared/config && git commit -m "Panel: menú agrupado por tareas, con sinónimos y acciones rápidas"`

---

### Task 2: Lógica pura del buscador y de los grupos abiertos

**Files:**
- Create: `apps/web/src/shared/lib/admin-nav-search.ts`
- Test: `apps/web/src/shared/lib/admin-nav-search.test.ts`

**Interfaces:**
- Consumes: `AdminNavItem`, `AdminQuickAction` (Task 1).
- Produces:
  - `interface AdminSearchTarget { id: string; kind: "section" | "action" | "data"; label: string; href: string; keywords: readonly string[] }`
  - `buildSearchTargets(items: readonly AdminNavItem[], actions: readonly AdminQuickAction[]): AdminSearchTarget[]` — secciones permitidas + acciones cuya sección está entre ellas.
  - `searchAdmin(query: string, targets: readonly AdminSearchTarget[], allowedSections: readonly string[]): AdminSearchTarget[]`
  - `openGroups(groups: readonly string[], closed: readonly string[], activeGroup: string | null): string[]`
  - `parseClosedGroups(raw: string | null): string[]`

- [ ] **Step 1: Pruebas que fallan** (`admin-nav-search.test.ts`):

```ts
import { describe, expect, it } from "vitest";

import { adminNav, adminQuickActions } from "@/shared/config/routes";

import { buildSearchTargets, openGroups, parseClosedGroups, searchAdmin } from "./admin-nav-search";

const all = buildSearchTargets(adminNav, adminQuickActions);
const sections = adminNav.map((i) => i.section);
const labels = (q: string, allowed = sections) => searchAdmin(q, all, allowed).map((t) => t.label);

describe("searchAdmin", () => {
  it("no muestra nada con el campo vacío", () => {
    expect(labels("  ")).toEqual([]);
  });

  it("encuentra por sinónimo", () => {
    expect(labels("stock")).toEqual(expect.arrayContaining(["Ajustar stock", "Inventario"]));
    expect(labels("envío")).toContain("Despacho y retiro");
  });

  it("ignora tildes y mayúsculas", () => {
    expect(labels("CATEGORIA")).toContain("Categorías");
  });

  it("pone primero lo que coincide por nombre", () => {
    const result = labels("producto");
    expect(result.indexOf("Productos")).toBeLessThan(result.indexOf("Nuevo producto"));
  });

  it("termina con la búsqueda en pedidos y productos", () => {
    const result = searchAdmin("TK-1053", all, sections);
    expect(result.slice(-2).map((t) => t.href)).toEqual([
      "/admin/pedidos?q=TK-1053",
      "/admin/productos?q=TK-1053",
    ]);
  });

  it("no ofrece secciones ni búsquedas que el rol no ve", () => {
    const limited = buildSearchTargets(
      adminNav.filter((i) => i.section === "pedidos"),
      adminQuickActions,
    );
    const result = searchAdmin("producto", limited, ["pedidos"]);
    expect(result.map((t) => t.label)).not.toContain("Nuevo producto");
    expect(result.map((t) => t.href)).not.toContain("/admin/productos?q=producto");
  });
});

describe("openGroups", () => {
  const groups = ["Ventas", "Catálogo", "Informes"];
  it("abre todos menos los cerrados", () => {
    expect(openGroups(groups, ["Informes"], null)).toEqual(["Ventas", "Catálogo"]);
  });
  it("el grupo de la página actual siempre está abierto", () => {
    expect(openGroups(groups, ["Informes"], "Informes")).toEqual(groups);
  });
});

describe("parseClosedGroups", () => {
  it("lee la lista guardada y descarta lo inválido", () => {
    expect(parseClosedGroups('["Informes"]')).toEqual(["Informes"]);
    expect(parseClosedGroups("no es json")).toEqual([]);
    expect(parseClosedGroups(null)).toEqual([]);
    expect(parseClosedGroups('[1,"Ventas"]')).toEqual(["Ventas"]);
  });
});
```

- [ ] **Step 2:** `npx vitest run src/shared/lib/admin-nav-search.test.ts` → FAIL (módulo no existe).

- [ ] **Step 3: Implementar** `admin-nav-search.ts`:

```ts
import type { AdminNavItem, AdminQuickAction } from "@/shared/config/routes";

/** Un resultado del buscador «Ir a…». */
export interface AdminSearchTarget {
  id: string;
  kind: "section" | "action" | "data";
  label: string;
  href: string;
  keywords: readonly string[];
}

/** Minúsculas y sin tildes: «Categoría» y «categoria» son lo mismo. */
const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

const words = (text: string) => fold(text).split(/[^a-z0-9ñ-]+/).filter(Boolean);

/** Secciones visibles para el rol y las acciones de esas secciones. */
export function buildSearchTargets(
  items: readonly AdminNavItem[],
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
const matches = (queryWords: string[], text: string) => {
  const target = words(text);
  return queryWords.every((q) => target.some((w) => w.startsWith(q)));
};

/** Búsquedas en los listados que ya filtran por texto (parámetro `q`). */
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

/** Lista de grupos cerrados guardada en el navegador; cualquier cosa rara = ninguno. */
export function parseClosedGroups(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}
```

Nota: `encodeURIComponent("TK-1053")` es `TK-1053`, por eso la prueba lo espera literal.

- [ ] **Step 4:** `npx prettier --write src/shared/lib && npx vitest run src/shared/lib/admin-nav-search.test.ts && npx eslint src/shared/lib` → PASS.

- [ ] **Step 5: Commit.** `git add apps/web/src/shared/lib/admin-nav-search* && git commit -m "Panel: lógica del buscador «Ir a…» y de los grupos abiertos"`

---

### Task 3: Grupos plegables en el menú

**Files:**
- Modify: `apps/web/src/shared/ui/layout/admin-frame.tsx` (render del `<nav>`)

**Interfaces:**
- Consumes: `openGroups`, `parseClosedGroups` (Task 2); `isActiveAdminHref` (existente).
- Produces: nada nuevo hacia afuera; `AdminFrame` mantiene sus props (Task 4 le suma `search`).

- [ ] **Step 1: Estado guardado.** Agregar en `admin-frame.tsx`, fuera del componente:

```ts
const CLOSED_KEY = "tk-panel-grupos-cerrados";
const closedListeners = new Set<() => void>();

function readClosed(): string {
  try {
    return window.localStorage.getItem(CLOSED_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function subscribeClosed(onChange: () => void) {
  closedListeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    closedListeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function saveClosed(groups: string[]) {
  try {
    window.localStorage.setItem(CLOSED_KEY, JSON.stringify(groups));
  } catch {
    // Sin almacenamiento (modo privado estricto): el cambio vale solo hasta recargar.
  }
  for (const listener of closedListeners) listener();
}
```

Dentro de `AdminFrame`:

```ts
const closedRaw = useSyncExternalStore(subscribeClosed, readClosed, () => "[]");
const closed = parseClosedGroups(closedRaw);
const activeGroup =
  groups.find(({ items }) => items.some((item) => isActiveAdminHref(pathname, item.href)))?.group ?? null;
const visible = openGroups(groups.map((g) => g.group), closed, activeGroup);
const toggleGroup = (group: string) =>
  saveClosed(closed.includes(group) ? closed.filter((g) => g !== group) : [...closed, group]);
```

(Si `localStorage` falla al escribir, el listener vuelve a leer `"[]"`; aceptable: sin almacenamiento todo queda abierto, como dice el spec.)

- [ ] **Step 2: Render.** Reemplazar el `<p id={`grupo-${index}`}…>` por un botón y ocultar la lista cuando el grupo está cerrado:

```tsx
const isOpen = visible.includes(group);
const listId = `grupo-lista-${index}`;
// …
<button
  type="button"
  id={`grupo-${index}`}
  aria-expanded={isOpen}
  aria-controls={listId}
  onClick={() => toggleGroup(group)}
  className="flex min-h-11 w-full items-center gap-2 rounded-full px-3 pt-4 pb-1.5 text-left text-[11px] font-extrabold tracking-[1.5px] text-text-secondary uppercase hover:text-text-primary"
>
  <span aria-hidden className={`size-[9px] rounded-[3px] ${GROUP_DOT[index % GROUP_DOT.length]}`} />
  <span className="flex-1">{group}</span>
  <ChevronRightIcon
    size={14}
    className={`motion-safe:transition-transform ${isOpen ? "rotate-90" : ""}`}
  />
</button>
<ul id={listId} aria-labelledby={`grupo-${index}`} hidden={!isOpen} className="flex flex-col gap-0.5">
```

`GROUP_DOT` suma un quinto color: `["bg-brand-blue", "bg-brand-yellow", "bg-brand-green", "bg-brand-purple", "bg-brand-red"]`. Importar `ChevronRightIcon` y las dos funciones de `@/shared/lib/admin-nav-search`.

- [ ] **Step 3: Verificar.** `npx prettier --write src/shared/ui/layout && npx tsc --noEmit -p . && npx eslint src/shared/ui/layout` → sin errores. En el navegador (`/admin`): cerrar «Informes», recargar → sigue cerrado; entrar a `/admin/reportes` → «Informes» abierto.

- [ ] **Step 4: Commit.** `git add apps/web/src/shared/ui/layout/admin-frame.tsx && git commit -m "Panel: grupos del menú plegables, recordados en el navegador"`

---

### Task 4: Componente «Ir a…» con Ctrl+K

**Files:**
- Create: `apps/web/src/shared/ui/layout/admin-quick-search.tsx`
- Modify: `apps/web/src/shared/ui/layout/admin-shell.tsx`, `apps/web/src/shared/ui/layout/admin-frame.tsx`

**Interfaces:**
- Consumes: `AdminSearchTarget`, `buildSearchTargets`, `searchAdmin` (Task 2); `adminQuickActions` (Task 1).
- Produces: `AdminQuickSearch({ targets, allowedSections, onOpenRequest }: { targets: readonly AdminSearchTarget[]; allowedSections: readonly string[]; onOpenRequest?: () => void })`; `AdminFrame` suma la prop `search: ReactNode`.

- [ ] **Step 1: Componente** `admin-quick-search.tsx`:

```tsx
"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { searchAdmin, type AdminSearchTarget } from "@/shared/lib/admin-nav-search";
import { SearchIcon } from "@/shared/ui/icons";

const KIND_LABEL: Record<AdminSearchTarget["kind"], string> = {
  section: "Sección",
  action: "Acción",
  data: "Buscar",
};

/**
 * Buscador «Ir a…» del menú del panel (combobox con lista). Ctrl+K / Cmd+K lo
 * enfoca desde cualquier página; `onOpenRequest` abre el menú en móvil.
 */
export function AdminQuickSearch({
  targets,
  allowedSections,
  onOpenRequest,
}: {
  targets: readonly AdminSearchTarget[];
  allowedSections: readonly string[];
  onOpenRequest?: () => void;
}) {
  const router = useRouter();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const results = searchAdmin(query, targets, allowedSections);
  const expanded = results.length > 0;

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenRequest?.();
        // El menú móvil se vuelve visible en el siguiente cuadro.
        requestAnimationFrame(() => input.current?.focus());
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onOpenRequest]);

  function go(target: AdminSearchTarget | undefined) {
    if (!target) return;
    setQuery("");
    router.push(target.href as Parameters<typeof router.push>[0]);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && expanded) {
      event.preventDefault();
      setActive((i) => (i + 1) % results.length);
    } else if (event.key === "ArrowUp" && expanded) {
      event.preventDefault();
      setActive((i) => (i - 1 + results.length) % results.length);
    } else if (event.key === "Enter" && expanded) {
      event.preventDefault();
      go(results[Math.min(active, results.length - 1)]);
    } else if (event.key === "Escape" && query !== "") {
      event.stopPropagation();
      setQuery("");
    }
  }

  const listId = `${id}-lista`;
  const optionId = (n: number) => `${id}-op-${n}`;
  const current = Math.min(active, results.length - 1);

  return (
    <div className="relative px-1 pt-2">
      <label htmlFor={`${id}-campo`} className="sr-only">
        Ir a una sección o acción
      </label>
      <div className="flex min-h-11 items-center gap-2 rounded-full border-2 border-input-border bg-input px-3 focus-within:border-brand-blue">
        <SearchIcon size={18} className="shrink-0 text-text-secondary" />
        <input
          ref={input}
          id={`${id}-campo`}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={expanded ? optionId(current) : undefined}
          placeholder="Ir a…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          className="min-w-0 flex-1 bg-transparent text-sm font-bold outline-none placeholder:text-text-secondary"
        />
        <kbd aria-hidden className="text-[11px] font-bold text-text-secondary max-[760px]:hidden">
          Ctrl K
        </kbd>
      </div>
      <p aria-live="polite" className="sr-only">
        {query.trim() === "" ? "" : `${results.length} resultado${results.length === 1 ? "" : "s"}`}
      </p>
      <ul
        id={listId}
        role="listbox"
        aria-label="Resultados"
        hidden={!expanded}
        className="absolute inset-x-1 top-full z-50 mt-1 max-h-80 overflow-y-auto rounded-2xl border-2 border-border bg-surface p-1 shadow-[0_12px_32px_rgb(31_42_68/0.18)]"
      >
        {results.map((target, n) => (
          <li
            key={target.id}
            id={optionId(n)}
            role="option"
            aria-selected={n === current}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => go(target)}
            onMouseEnter={() => setActive(n)}
            className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-bold ${
              n === current ? "bg-soft-blue text-text-primary" : "text-text-body"
            }`}
          >
            <span className="min-w-0 truncate">{target.label}</span>
            <span className="shrink-0 text-[11px] font-extrabold text-text-secondary uppercase">
              {KIND_LABEL[target.kind]}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

- [ ] **Step 2: Conectar.** En `admin-shell.tsx` (servidor), armar los destinos y pasarlos a `AdminFrame` como datos (no como elemento, porque `onOpenRequest` vive en el cliente):

```tsx
import { adminQuickActions, ADMIN_NAV_GROUPS, type AdminNavItem } from "@/shared/config/routes";
import { buildSearchTargets } from "@/shared/lib/admin-nav-search";
// …
const searchTargets = buildSearchTargets(items, adminQuickActions);
const allowedSections = items.map((item) => item.section);
// …
<AdminFrame groups={groups} search={{ targets: searchTargets, allowedSections }} roleLabel={roleLabel} signOut={signOut}>
```

En `admin-frame.tsx`: prop nueva `search: { targets: readonly AdminSearchTarget[]; allowedSections: readonly string[] }` y, bajo el logo:

```tsx
<AdminQuickSearch
  targets={search.targets}
  allowedSections={search.allowedSections}
  onOpenRequest={() => setOpen(true)}
/>
```

`onOpenRequest` no hace nada visible en escritorio (`menuOpen` solo aplica en móvil). En el `useEffect` que enfoca el enlace actual al abrir el menú móvil, no robar el foco si ya está en el buscador: cambiar `current?.focus()` por `if (!sidebar.current?.contains(document.activeElement)) current?.focus();`.

- [ ] **Step 3: Verificar.** `npx prettier --write src/shared/ui/layout && npx tsc --noEmit -p . && npx eslint src/shared/ui/layout && npx vitest run` → todo PASS. En el navegador: Ctrl+K enfoca; «stock» + Enter abre Inventario; «TK» muestra «Buscar «TK» en pedidos»; Escape limpia; en móvil Ctrl+K abre el menú con el campo enfocado.

- [ ] **Step 4: Commit.** `git add apps/web/src/shared/ui/layout && git commit -m "Panel: buscador «Ir a…» con Ctrl+K"`

---

### Task 5: Manual del panel y verificación final

**Files:**
- Modify: `docs/MANUAL_PANEL.md` (después de «Lo que hay que saber primero»)

- [ ] **Step 1: Sección nueva:**

```markdown
## Moverse por el panel

El menú de la izquierda agrupa las secciones por tarea:

- **Ventas:** Resumen, Pedidos, Pagos y conciliación, Solicitudes.
- **Catálogo:** Productos, Categorías, Inventario, Catálogo externo.
- **Tienda online:** Banners, Trabajos realizados, Cupones, Apariencia de la tienda.
- **Configuración:** Despacho y retiro, Compras en línea, Usuarios y roles.
- **Informes:** Reportes, Monitoreo, Correos, Suscriptores, Historial de actividad.

Pulsa el título de un grupo para plegarlo o desplegarlo; el panel lo recuerda en ese navegador. El grupo de la página en que estás siempre se ve abierto.

**«Ir a…»** (arriba del menú, o **Ctrl+K**): escribe lo que buscas y pulsa Enter. Entiende sinónimos («stock» lleva a Inventario, «envío» a Despacho), acciones («nuevo producto», «pausar compras») y busca en pedidos o productos («TK-1053», «Camila»).
```

- [ ] **Step 2: Verificación final.** `npx vitest run && npx tsc --noEmit -p . && npx eslint .` desde `apps/web` → todo PASS. Revisión manual con un usuario Operador: el menú y el buscador solo muestran sus secciones.

- [ ] **Step 3: Commit.** `git add docs/MANUAL_PANEL.md && git commit -m "Manual del panel: cómo moverse por el menú y el buscador «Ir a…»"`
