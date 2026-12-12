import { describe, expect, it } from "vitest";

import {
  ADMIN_NAV_GROUPS,
  adminNav,
  buildCategoryNav,
  CATEGORY_COLORS,
  CATEGORY_TONE_CLASS,
  DEFAULT_HEADER_CATEGORIES,
  footerHelpNav,
  isActiveAdminHref,
  resolveCategoryColors,
} from "./routes";

describe("adminNav", () => {
  it("tiene las 20 secciones agrupadas en el orden de la maqueta (con Monitoreo, Trabajos realizados, Catálogo externo y Compras en línea)", () => {
    expect(adminNav).toHaveLength(20);
    const groups = [...new Set(adminNav.map((item) => item.group))];
    expect(groups).toEqual([...ADMIN_NAV_GROUPS]);
  });

  it("Trabajos realizados va en Tienda, después de Banners", () => {
    const sections = adminNav.map((item) => item.section);
    expect(sections.indexOf("trabajos")).toBe(sections.indexOf("banners") + 1);
    expect(adminNav.find((item) => item.section === "trabajos")).toMatchObject({
      href: "/admin/trabajos",
      label: "Trabajos realizados",
      group: "Tienda",
    });
  });
});

describe("Compras en línea", () => {
  it("va en Tienda, después de Despacho y retiro", () => {
    const sections = adminNav.map((item) => item.section);
    expect(sections.indexOf("compras")).toBe(sections.indexOf("despacho") + 1);
    expect(adminNav.find((item) => item.section === "compras")).toMatchObject({
      href: "/admin/compras",
      group: "Tienda",
    });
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
