import { describe, expect, it } from "vitest";

import {
  COLOR_PRODUCTS,
  findTarget,
  newSkus,
  planColorVariants,
  type ColorPlan,
  type ColorProductRow,
  type ColorVariantRow,
} from "../src/services/color-variants.js";

const variant = (v: Partial<ColorVariantRow>): ColorVariantRow => ({
  id: "v-base",
  sku: "TK-6703",
  optionLabel: null,
  color: null,
  price: 89990,
  compareAtPrice: 99990,
  sortOrder: 0,
  ...v,
});

const simple: ColorProductRow = {
  name: "Mesa párvulo JUNJI",
  optionName: null,
  variants: [variant({})],
};

/** Lo que hace el script con la base, en memoria. */
function apply(product: ColorProductRow, plan: ColorPlan): ColorProductRow {
  const variants = product.variants.map((v) => {
    const u = plan.updates.find((x) => x.id === v.id);
    return u ? { ...v, optionLabel: u.optionLabel, color: u.color } : v;
  });
  for (const c of plan.creates) {
    variants.push({
      id: `v-${c.sku}`,
      sku: c.sku,
      optionLabel: c.optionLabel,
      color: c.color,
      price: c.price,
      compareAtPrice: c.compareAtPrice,
      sortOrder: c.sortOrder,
    });
  }
  return { ...product, optionName: plan.setOptionName ? "Color" : product.optionName, variants };
}

describe("planColorVariants", () => {
  it("crea Azul, Verde y Amarillo con el precio de la base y deja la base como Blanco", () => {
    const plan = planColorVariants(simple, new Set());
    expect(plan.action).toBe("creado");
    expect(plan.setOptionName).toBe(true);
    expect(plan.updates).toEqual([{ id: "v-base", optionLabel: "Blanco", color: "Blanco" }]);
    expect(newSkus(plan)).toEqual(["TK-6703-AZUL", "TK-6703-VERDE", "TK-6703-AMARILLO"]);
    for (const c of plan.creates) {
      expect(c).toMatchObject({ price: 89990, compareAtPrice: 99990, stockPhysical: 0 });
    }
    expect(plan.creates.map((c) => c.sortOrder)).toEqual([1, 2, 3]);
  });

  it("es idempotente: correrlo dos veces deja lo mismo y la segunda vez no cambia nada", () => {
    const once = apply(simple, planColorVariants(simple, new Set()));
    const second = planColorVariants(once, new Set());
    expect(second).toMatchObject({ action: "ya estaba", setOptionName: false });
    expect(second.updates).toEqual([]);
    expect(second.creates).toEqual([]);
    expect(apply(once, second)).toEqual(once);
  });

  it("la base conserva id, SKU y precio (no se recrea)", () => {
    const once = apply(simple, planColorVariants(simple, new Set()));
    expect(once.variants[0]).toEqual({
      ...simple.variants[0],
      optionLabel: "Blanco",
      color: "Blanco",
    });
  });

  it("completa un producto que ya tenía Blanco y Azul: actualizado", () => {
    const mesa: ColorProductRow = {
      name: "Mesa párvulo cuadrada",
      optionName: "Color",
      variants: [
        variant({ id: "b", sku: "TK-7346", optionLabel: "Blanco" }),
        variant({ id: "a", sku: "TK-7346-AZUL", optionLabel: "Azul", sortOrder: 1 }),
      ],
    };
    const plan = planColorVariants(mesa, new Set());
    expect(plan.action).toBe("actualizado");
    expect(newSkus(plan)).toEqual(["TK-7346-VERDE", "TK-7346-AMARILLO"]);
    expect(plan.creates.map((c) => c.sortOrder)).toEqual([2, 3]);
    const after = apply(mesa, plan);
    expect(planColorVariants(after, new Set()).action).toBe("ya estaba");
  });

  it("salta un producto con otra opción (tamaño)", () => {
    const cama: ColorProductRow = {
      name: "Cama",
      optionName: null,
      variants: [
        variant({ id: "1", sku: "C-1", optionLabel: "1 plaza" }),
        variant({ id: "2", sku: "C-2", optionLabel: "2 plazas" }),
      ],
    };
    expect(planColorVariants(cama, new Set()).action).toBe("saltado");
    expect(planColorVariants({ ...simple, optionName: "Tamaño" }, new Set())).toMatchObject({
      action: "saltado",
      creates: [],
      updates: [],
    });
  });

  it("salta el producto entero si un SKU nuevo ya existe en otro producto", () => {
    const plan = planColorVariants(simple, new Set(["TK-6703-VERDE"]));
    expect(plan).toMatchObject({ action: "saltado", setOptionName: false, updates: [] });
    expect(plan.reason).toContain("TK-6703-VERDE");
    expect(plan.creates).toEqual([]);
  });
});

describe("findTarget", () => {
  const products = [
    { name: "Set mesa y silla, con escotadura", slug: "otro-slug" },
    { name: "Librero Montessori", slug: "librero-montesori" },
  ];

  it("busca por slug y, si no, por nombre sin tildes ni puntuación", () => {
    const set = {
      name: "Set mesa y silla con escotadura",
      slug: "set-mesa-y-silla-con-escotadura",
    };
    expect(findTarget(set, products)?.slug).toBe("otro-slug");
    expect(findTarget({ name: "x", slug: "librero-montesori" }, products)?.name).toBe(
      "Librero Montessori",
    );
    expect(findTarget({ name: "No existe", slug: "no-existe" }, products)).toBeNull();
  });

  it("la lista tiene los 23 muebles", () => {
    expect(COLOR_PRODUCTS).toHaveLength(23);
  });
});
