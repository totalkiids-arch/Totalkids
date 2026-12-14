import { describe, expect, it } from "vitest";

import { adminNav, adminQuickActions } from "@/shared/config/routes";

import { buildSearchTargets, openGroups, parseClosedGroups, searchAdmin } from "./admin-nav-search";

const all = buildSearchTargets(adminNav, adminQuickActions);
const sections: string[] = adminNav.map((i) => i.section);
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
