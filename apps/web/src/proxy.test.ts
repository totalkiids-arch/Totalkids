import { describe, expect, it } from "vitest";

import { legacyCategoryRedirect } from "./proxy";

const redirect = (url: string) => legacyCategoryRedirect(new URL(url))?.toString() ?? null;

describe("URLs antiguas de categoría", () => {
  it("llevan a /catalogo/<slug> conservando el resto de la consulta", () => {
    expect(redirect("https://totalkids.cl/catalogo?categoria=cunas")).toBe(
      "https://totalkids.cl/catalogo/cunas",
    );
    expect(
      redirect("https://totalkids.cl/catalogo?orden=menor-precio&categoria=mesas&pagina=2"),
    ).toBe("https://totalkids.cl/catalogo/mesas?orden=menor-precio&pagina=2");
  });

  it("no redirigen sin categoría, con un slug inválido ni fuera de /catalogo", () => {
    expect(redirect("https://totalkids.cl/catalogo?q=mesa")).toBeNull();
    expect(redirect("https://totalkids.cl/catalogo?categoria=Mal%20Slug!")).toBeNull();
    expect(redirect("https://totalkids.cl/servicios?categoria=cunas")).toBeNull();
  });
});
