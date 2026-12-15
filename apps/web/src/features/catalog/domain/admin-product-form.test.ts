import { describe, expect, it } from "vitest";

import type { AdminProduct, ExtraOption } from "./admin-product";
import {
  emptyProductFormValues,
  fieldId,
  isNewVariantId,
  parseAmount,
  productToFormValues,
  toProductDraft,
  emptyVariant,
  withJunjiColors,
} from "./admin-product-form";

const extraOptions: ExtraOption[] = [
  { code: "armado", name: "Armado", requiresText: false, price: null, textMaxLength: null },
  { code: "nombre", name: "Nombre", requiresText: true, price: 4000, textMaxLength: 20 },
];

const product: AdminProduct = {
  id: "p1",
  slug: "mesa",
  name: "Mesa",
  category: "c-mesas",
  categories: ["c-mesas", "c-junji"],
  levels: ["transicion"],
  materials: ["madera"],
  description: "Texto",
  dimensions: "Alto 50 cm",
  optionName: null,
  beeswaxFinish: true,
  variants: [
    {
      id: "v1",
      sku: "TK-1",
      option: null,
      color: null,
      price: 1000,
      compareAtPrice: 1200,
      physical: 4,
      reserved: 1,
    },
  ],
  extras: [{ code: "nombre", price: 5000, textMaxLength: null }],
  status: "active",
  images: [
    {
      id: "i1",
      src: "/a.webp",
      width: 10,
      height: 10,
      alt: "Mesa",
      maskSrc: null,
      variantId: null,
    },
  ],
  reference: null,
};

describe("parseAmount", () => {
  it("convierte enteros y deja inválidos los textos con separadores", () => {
    expect(parseAmount(" 129990 ")).toBe(129990);
    expect(parseAmount("12.5")).toBe(12.5);
    expect(parseAmount("")).toBeNaN();
    expect(parseAmount("12,990")).toBeNaN();
    expect(parseAmount("1e3")).toBeNaN();
  });
});

describe("formulario de producto", () => {
  it("ida y vuelta conserva el producto", () => {
    const draft = toProductDraft(productToFormValues(product, extraOptions), null);
    expect(draft).toMatchObject({
      name: "Mesa",
      category: "c-mesas",
      categories: ["c-mesas", "c-junji"],
      optionName: "",
      variants: [
        { id: "v1", sku: "TK-1", option: null, price: 1000, compareAtPrice: 1200, physical: 4 },
      ],
      extras: [
        { code: "armado", offered: false, price: null, textMaxLength: null },
        { code: "nombre", offered: true, price: 5000, textMaxLength: null },
      ],
      publish: true,
      imageAlts: ["Mesa"],
      newImage: null,
    });
  });

  it("muestra todos los extras de la tienda y marca los ofrecidos", () => {
    const values = productToFormValues(product, extraOptions);
    expect(values.extras.map((e) => [e.code, e.offered, e.price])).toEqual([
      ["armado", false, ""],
      ["nombre", true, "5000"],
    ]);
    expect(values.extras[1]?.defaultTextMaxLength).toBe(20);
  });

  it("un producto no publicado se muestra sin marcar «visible»", () => {
    expect(productToFormValues({ ...product, status: "draft" }, []).publish).toBe(false);
    expect(productToFormValues({ ...product, status: "inactive" }, []).status).toBe("inactive");
  });

  it("la categoría principal va primera y sin duplicarse", () => {
    const values = {
      ...productToFormValues(product, extraOptions),
      category: "c-junji",
      categories: ["c-mesas", "c-junji"],
    };
    expect(toProductDraft(values, null).categories).toEqual(["c-junji", "c-mesas"]);
  });

  it("precio anterior vacío o 0 significa sin oferta; descarta niveles desconocidos", () => {
    const values = productToFormValues(product, extraOptions);
    values.variants = values.variants.map((v) => ({ ...v, compareAtPrice: "0" }));
    values.levels = ["transicion", "inventado"];
    const draft = toProductDraft(values, null);
    expect(draft.variants.map((v) => v.compareAtPrice)).toEqual([null]);
    expect(draft.levels).toEqual(["transicion"]);
  });

  it("una variante nueva no lleva id y una guardada sí", () => {
    const values = productToFormValues(product, extraOptions);
    values.variants.push({
      id: "nueva-abc",
      sku: "TK-2",
      option: "",
      color: "",
      price: "2000",
      compareAtPrice: "",
      physical: "3",
      reserved: 0,
    });
    const draft = toProductDraft(values, null);
    expect(draft.variants.map((v) => [v.id, v.physical])).toEqual([
      ["v1", 4],
      [null, 3],
    ]);
    expect(isNewVariantId("nueva-abc")).toBe(true);
    expect(isNewVariantId("v1")).toBe(false);
  });

  it("la imagen nueva lleva el tipo, el tamaño y su descripción", () => {
    const values = { ...productToFormValues(product, extraOptions), newImageAlt: " Mesa azul " };
    expect(toProductDraft(values, { type: "image/png", size: 10 }).newImage).toEqual({
      type: "image/png",
      size: 10,
      alt: "Mesa azul",
      variantId: null,
    });
  });

  it("cada foto lleva su variante guardada; una desconocida o nueva queda como general", () => {
    const base = productToFormValues(product, extraOptions);
    const variantId = base.variants[0]?.id ?? "";
    const values = {
      ...base,
      images: base.images.map((image) => ({ ...image, variantId })),
      newImageVariant: "nueva-1",
    };
    const draft = toProductDraft(values, { type: "image/png", size: 10 });
    expect(draft.imageVariants).toEqual([variantId]);
    expect(draft.newImage?.variantId).toBeNull();
    const other = { ...values, images: values.images.map((i) => ({ ...i, variantId: "otra" })) };
    expect(toProductDraft(other, null).imageVariants).toEqual([null]);
  });

  it("el formulario nuevo trae una variante vacía y parte como borrador", () => {
    const values = emptyProductFormValues("c-cunas", "nueva-1", extraOptions);
    expect(values.variants).toHaveLength(1);
    expect(values.category).toBe("c-cunas");
    expect(values.publish).toBe(false);
    expect(values.extras.every((e) => !e.offered)).toBe(true);
  });

  it("arma ids HTML a partir de la ruta del campo", () => {
    expect(fieldId("variants.0.sku")).toBe("campo-variants-0-sku");
  });
});

describe("colores JUNJI", () => {
  const ids = () => {
    let n = 0;
    return () => `nueva-${String((n += 1))}`;
  };

  it("la variante sin opción toma el primer color y se crean los otros 4 con SKU y precio de la base", () => {
    const base = emptyProductFormValues("cat", "nueva-0", []);
    base.variants = [{ ...emptyVariant("nueva-0"), sku: "MESA-01", price: "45990" }];
    const result = withJunjiColors(base, ids());
    if ("error" in result) throw new Error(result.error);
    expect(result.values.optionName).toBe("Color");
    expect(result.values.variants.map((v) => [v.option, v.sku, v.price])).toEqual([
      ["Azul", "MESA-01", "45990"],
      ["Verde", "MESA-01-VERDE", "45990"],
      ["Rojo", "MESA-01-ROJO", "45990"],
      ["Amarillo", "MESA-01-AMARILLO", "45990"],
      ["Rosado", "MESA-01-ROSADO", "45990"],
    ]);
  });

  it("no repite los colores que ya están (sin importar tildes ni mayúsculas) y respeta el nombre de la opción", () => {
    const base = emptyProductFormValues("cat", "nueva-0", []);
    base.optionName = "Colores";
    base.variants = [
      { ...emptyVariant("nueva-0"), sku: "S-1", option: "rojo" },
      { ...emptyVariant("v2"), sku: "S-2", option: "Azul" },
    ];
    const result = withJunjiColors(base, ids());
    if ("error" in result) throw new Error(result.error);
    expect(result.values.optionName).toBe("Colores");
    expect(result.values.variants.map((v) => v.option)).toEqual([
      "rojo",
      "Azul",
      "Verde",
      "Amarillo",
      "Rosado",
    ]);
  });

  it("con variantes de otra opción que no dejan espacio para los 5 colores, avisa", () => {
    const base = emptyProductFormValues("cat", "nueva-0", []);
    base.variants = [
      { ...emptyVariant("nueva-0"), sku: "S-1", option: "1 plaza" },
      { ...emptyVariant("v2"), sku: "S-2", option: "2 plazas" },
    ];
    expect(withJunjiColors(base, ids())).toHaveProperty("error");
  });
});

describe("color libre de la variante", () => {
  it("guarda el tono elegido; si es el mismo que da el nombre, deja null", async () => {
    const { chosenColor, pickerColor, swatchFor } = await import("./color-swatch");
    expect(chosenColor("#12AB9C", "Turquesa claro")).toBe("#12ab9c");
    // El tono que ya da el nombre no se guarda: la tienda lo deduce.
    expect(chosenColor("#2bb5b0", "Turquesa claro")).toBeNull();
    expect(chosenColor(swatchFor("Azul") ?? "", "Azul")).toBeNull();
    expect(chosenColor("#c8c8c8", "Sin nombre conocido")).toBeNull();
    expect(chosenColor("rojo", "Rojo")).toBeNull();
    expect(pickerColor("#123456", "Azul")).toBe("#123456");
    expect(pickerColor("", "Verde")).toBe(swatchFor("Verde"));
    expect(swatchFor("#ABCDEF")).toBe("#abcdef");
  });
});
