import { describe, expect, it } from "vitest";

import {
  containsPattern,
  foldSearch,
  searchTerms,
  singular,
} from "../src/services/catalog-search.js";

describe("búsqueda inteligente: términos", () => {
  it("compara como suena: sin tildes, z = s, v = b, sin h, ll = y", () => {
    expect(foldSearch("Baúl")).toBe("baul");
    expect(foldSearch("Meza")).toBe("mesa");
    expect(foldSearch("Silla")).toBe("siya");
    expect(foldSearch("Hamaca")).toBe("amaca");
    expect(foldSearch("Velador")).toBe("belador");
  });

  it("lleva al singular", () => {
    expect(singular("mesas")).toBe("mesa");
    expect(singular("colcones")).toBe("colcon");
    expect(singular("baules")).toBe("baul");
    expect(singular("mesa")).toBe("mesa");
    expect(singular("tres")).toBe("tres");
  });

  it("suma los sinónimos del grupo", () => {
    expect(searchTerms("Camas")).toEqual(expect.arrayContaining(["cama", "cuna", "catre"]));
    expect(searchTerms("repisas")).toEqual(expect.arrayContaining(["estante", "librero"]));
    expect(searchTerms("Escritorio")).toContain("mesa");
    expect(searchTerms("juguete")).toEqual(["juguete"]);
    expect(searchTerms("   ")).toEqual([]);
  });

  it("escapa los comodines de LIKE", () => {
    expect(containsPattern("100%")).toBe("%100\\%%");
    expect(containsPattern("a_b")).toBe("%a\\_b%");
  });
});
