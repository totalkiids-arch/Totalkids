import request from "supertest";
import { describe, expect, it } from "vitest";

import { normalizeStorePath } from "../src/services/monitoring/page-views.js";
import { buildTestApp, csrfHeaders } from "./helpers.js";

// Monitoreo sin base de datos: qué páginas se cuentan y cómo, y la protección
// de la ruta pública. El conteo y el reporte: page-views.db.test.ts.
describe("páginas que se cuentan", () => {
  const path = (raw: string) => normalizeStorePath(raw)?.path ?? null;

  it("cuenta las páginas de la tienda sin la consulta ni la barra final", () => {
    expect(path("/")).toBe("/");
    expect(path("/catalogo?q=roja&orden=precio")).toBe("/catalogo");
    expect(path("/Servicios/")).toBe("/servicios");
    expect(path("/servicios/solicitar?servicio=armado")).toBe("/servicios/solicitar");
    expect(path("/checkout/resultado?pedido=TK-1048")).toBe("/checkout/resultado");
  });

  it("un producto se cuenta por su slug; el seguimiento, sin el número del pedido", () => {
    expect(normalizeStorePath("/producto/cuna-alta-junji")).toEqual({
      path: "/producto/cuna-alta-junji",
      productSlug: "cuna-alta-junji",
      categorySlug: null,
    });
    expect(path("/producto/../../admin")).toBe("/producto");
    expect(path("/seguimiento/TK-1048")).toBe("/seguimiento");
    expect(path("/catalogo/otra/cosa")).toBe("/catalogo");
  });

  it("el catálogo filtrado por categoría se cuenta por su slug, sin el resto de la consulta", () => {
    expect(normalizeStorePath("/catalogo?categoria=mesas&q=roja")).toEqual({
      path: "/categoria/mesas",
      productSlug: null,
      categorySlug: "mesas",
    });
    expect(path("/catalogo/?categoria=Sillas-JUNJI#arriba")).toBe("/categoria/sillas-junji");
    // Un slug con otra forma, vacío o en otra página no es una categoría.
    expect(path("/catalogo?categoria=../admin")).toBe("/catalogo");
    expect(path("/catalogo?categoria=")).toBe("/catalogo");
    expect(path(`/catalogo?categoria=${"a".repeat(81)}`)).toBe("/catalogo");
    expect(path("/servicios?categoria=mesas")).toBe("/servicios");
  });

  it("no cuenta el panel, la API ni rutas ajenas", () => {
    for (const raw of [
      "/admin",
      "/admin/pedidos",
      "/api/health",
      "https://x.cl/",
      "//x.cl",
      "",
      "x",
    ]) {
      expect(path(raw), raw).toBeNull();
    }
    expect(path(`/catalogo${"a".repeat(300)}`)).toBeNull();
  });
});

describe("POST /page-views", () => {
  const app = buildTestApp();
  const post = (body: unknown, headers: Record<string, string> = csrfHeaders()) =>
    request(app)
      .post("/api/v1/page-views")
      .set(headers)
      .send(body as object);

  it("exige CSRF y valida el cuerpo", async () => {
    expect((await post({ path: "/" }, {})).status).toBe(403);
    expect((await post({})).status).toBe(422);
    expect((await post({ path: "/admin", visit: "sí" })).status).toBe(422);
  });

  it("una ruta que no es de la tienda responde 204 sin tocar la base", async () => {
    // fakePrisma solo tiene $queryRaw: si se intentara guardar, sería un 500.
    expect((await post({ path: "/admin/pedidos" })).status).toBe(204);
  });
});
