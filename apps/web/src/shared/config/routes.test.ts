import { describe, expect, it } from "vitest";

import { ADMIN_NAV_GROUPS, adminNav, footerHelpNav, isActiveAdminHref } from "./routes";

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
