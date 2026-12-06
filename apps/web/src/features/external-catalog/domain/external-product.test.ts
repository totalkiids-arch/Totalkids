import { describe, expect, it } from "vitest";

import {
  canDraft,
  parseExternalQuery,
  statusActions,
  toApiSearch,
  toExternalSearch,
} from "./external-product";

describe("filtros del catálogo externo", () => {
  it("lee solo valores conocidos de la URL", () => {
    expect(
      parseExternalQuery({
        empresa: "clic_innova",
        estado: "nuevos",
        q: "  mesa   sala ",
        pagina: "3",
      }),
    ).toEqual({ source: "clic_innova", filter: "nuevos", q: "mesa sala", page: 3 });
    expect(parseExternalQuery({ empresa: "otra", estado: "x", pagina: "-1" })).toEqual({
      source: null,
      filter: null,
      q: "",
      page: 1,
    });
  });

  it("arma la URL del panel y la consulta de la API", () => {
    const query = parseExternalQuery({ empresa: "mobiland", estado: "descartados", q: "silla" });
    expect(toExternalSearch(query, { aviso: "descartado" })).toBe(
      "?empresa=mobiland&estado=descartados&q=silla&aviso=descartado",
    );
    expect(toExternalSearch({})).toBe("");
    expect(toApiSearch(query)).toBe("source=mobiland&status=discarded&q=silla&page=1&pageSize=20");
  });

  it("ofrece las acciones que corresponden al estado", () => {
    expect(statusActions("new")).toEqual(["reviewed", "discarded"]);
    expect(statusActions("discarded")).toEqual(["new"]);
    expect(statusActions("imported")).toEqual([]);
    expect(canDraft("imported")).toBe(false);
    expect(canDraft("gone")).toBe(true);
  });
});
