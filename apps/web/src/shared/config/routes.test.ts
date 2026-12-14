import { describe, expect, it } from "vitest";

import {
  ADMIN_NAV_GROUPS,
  adminNav,
  adminQuickActions,
  buildCategoryNav,
  CATEGORY_COLORS,
  CATEGORY_TONE_CLASS,
  DEFAULT_HEADER_CATEGORIES,
  footerHelpNav,
  isActiveAdminHref,
  resolveCategoryColors,
} from "./routes";

describe("adminNav", () => {
  it("agrupa las 19 secciones por tareas, en orden", () => {
    expect(ADMIN_NAV_GROUPS).toEqual([
      "Ventas",
      "Catálogo",
      "Tienda online",
      "Configuración",
      "Informes",
    ]);
    expect(adminNav).toHaveLength(20);
    const byGroup = (group: string) =>
      adminNav.filter((i) => i.group === group).map((i) => i.section);
    expect(byGroup("Ventas")).toEqual(["resumen", "pedidos", "pagos", "solicitudes"]);
    expect(byGroup("Catálogo")).toEqual([
      "productos",
      "categorias",
      "inventario",
      "catalogo-externo",
    ]);
    expect(byGroup("Tienda online")).toEqual(["trabajos", "portada", "cupones", "apariencia"]);
    expect(byGroup("Configuración")).toEqual(["despacho", "compras", "usuarios"]);
    expect(byGroup("Informes")).toEqual([
      "reportes",
      "monitoreo",
      "correos",
      "suscriptores",
      "actividad",
    ]);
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
    const sections = new Set<string>(adminNav.map((i) => i.section));
    for (const action of adminQuickActions) {
      expect(sections.has(action.section)).toBe(true);
      expect(action.href.startsWith("/admin")).toBe(true);
    }
    expect(adminQuickActions.map((a) => a.label)).toContain("Nuevo producto");
  });
});

describe("footerHelpNav", () => {
  it("enlaza «Quiénes somos» desde la columna Ayuda del pie", () => {
    expect(footerHelpNav).toContainEqual({ href: "/nosotros", label: "Quiénes somos" });
  });
});

describe("isActiveAdminHref", () => {
  it("marca el resumen solo en /admin", () => {
    expect(isActiveAdminHref("/admin", "/admin")).toBe(true);
    expect(isActiveAdminHref("/admin/pedidos", "/admin")).toBe(false);
  });

  it("marca la sección también en sus subrutas", () => {
    expect(isActiveAdminHref("/admin/pedidos/1042", "/admin/pedidos")).toBe(true);
    expect(isActiveAdminHref("/admin/productos/nuevo", "/admin/productos")).toBe(true);
    expect(isActiveAdminHref("/admin/productos/15", "/admin/productos")).toBe(true);
  });

  it("no confunde secciones con prefijo común", () => {
    expect(isActiveAdminHref("/admin/pagos", "/admin/pedidos")).toBe(false);
    expect(isActiveAdminHref("/admin/pedidosx", "/admin/pedidos")).toBe(false);
  });
});

describe("colores de las categorías", () => {
  it("las de partida conservan su color de la maqueta", () => {
    expect(resolveCategoryColors(DEFAULT_HEADER_CATEGORIES)).toEqual([
      "purple",
      "blue",
      "red",
      "green",
      "yellow",
      "navy",
      "outline",
    ]);
  });

  it("una categoría nueva sin color toma uno libre, no uno ya usado", () => {
    const colors = resolveCategoryColors([
      { slug: "cunas", color: "purple" },
      { slug: "mobiliario-integra" },
      { slug: "mesas", color: "blue" },
    ]);
    expect(colors[1]).not.toBe("purple");
    expect(colors[1]).not.toBe("blue");
    expect(new Set(colors).size).toBe(3);
  });

  it("el color elegido en el panel gana al de partida, y la de partida busca otro", () => {
    const colors = resolveCategoryColors([{ slug: "otra", color: "purple" }, { slug: "cunas" }]);
    expect(colors).toEqual(["purple", "blue"]);
  });

  it("no repite colores mientras queden libres", () => {
    const many = Array.from({ length: CATEGORY_COLORS.length }, (_, i) => ({ slug: `c-${i}` }));
    expect(new Set(resolveCategoryColors(many)).size).toBe(CATEGORY_COLORS.length);
  });

  it("cada color tiene sus clases, y las píldoras fijas siguen al final", () => {
    for (const color of CATEGORY_COLORS) expect(CATEGORY_TONE_CLASS[color.id]).toBeTruthy();
    const nav = buildCategoryNav([{ slug: "cunas", label: "Cunas" }]);
    expect(nav.map((item) => item.tone)).toEqual(["purple", "green", "offer"]);
  });
});
