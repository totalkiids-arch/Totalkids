import { describe, expect, it } from "vitest";

import {
  cheapestOption,
  clampQuantity,
  discountPercent,
  findVariant,
  galleryPhotos,
  initialOption,
  isMadeToOrder,
  lineTotal,
  maxQuantity,
  photoTint,
  pricesVary,
  REFERENCE_PHOTO_NOTE,
  referencePhotoNote,
  stockStatus,
  validatePersonalization,
  variantPhotoIndex,
  type ProductVariant,
} from "./product-detail";

const variant = (v: Partial<ProductVariant>): ProductVariant => ({
  sku: `SKU-${v.option ?? "unica"}`,
  option: null,
  price: 100000,
  compareAtPrice: null,
  available: 5,
  swatch: null,
  ...v,
});

describe("selección de variante", () => {
  const bed = {
    variants: [
      variant({ option: "1 plaza", available: 0 }),
      variant({ option: "1,5 plazas", available: 4 }),
    ],
  };

  it("parte por la primera variante con stock", () => {
    expect(initialOption(bed)).toBe("1,5 plazas");
  });

  it("encuentra la variante elegida", () => {
    expect(findVariant(bed, "1 plaza")?.available).toBe(0);
    expect(findVariant(bed, "2 plazas")).toBeNull();
  });

  it("un producto sin variantes tiene una sola opción null", () => {
    const simple = { variants: [variant({ option: null })] };
    expect(initialOption(simple)).toBeNull();
    expect(findVariant(simple, null)?.sku).toBe("SKU-unica");
  });
});

describe("stock y cantidad", () => {
  it("sin unidades terminadas el producto es a pedido", () => {
    expect(stockStatus({ available: 0 })).toEqual({ kind: "made-to-order" });
    expect(stockStatus({ available: 3 })).toEqual({ kind: "low", units: 3 });
    expect(stockStatus({ available: 4 })).toEqual({ kind: "in-stock" });
  });

  it("lo que supera el stock se fabrica a pedido", () => {
    expect(isMadeToOrder({ available: 0 })).toBe(true);
    expect(isMadeToOrder({ available: 2 }, 2)).toBe(false);
    expect(isMadeToOrder({ available: 2 }, 3)).toBe(true);
  });

  it("siempre se puede pedir hasta el máximo por línea", () => {
    expect(maxQuantity()).toBe(9);
    expect(clampQuantity(40)).toBe(9);
    expect(clampQuantity(0)).toBe(1);
  });
});

describe("precios", () => {
  it("calcula el descuento solo con ambos precios", () => {
    expect(discountPercent(80000, 100000)).toBe(20);
    expect(discountPercent(null, 100000)).toBeNull();
    expect(discountPercent(100000, 100000)).toBeNull();
  });

  it("suma los extras al precio unitario y multiplica por la cantidad", () => {
    expect(lineTotal({ price: 100000 }, [{ price: 15000 }, { price: 5000 }], 2)).toBe(240000);
  });

  it("no inventa un total si falta algún precio", () => {
    expect(lineTotal({ price: null }, [], 1)).toBeNull();
    expect(lineTotal({ price: 100000 }, [{ price: null }], 1)).toBeNull();
  });
});

describe("validatePersonalization", () => {
  const name = { personalization: { label: "Nombre del niño", hint: "", maxLength: 12 } };

  it("exige el texto y respeta el largo máximo", () => {
    expect(validatePersonalization(name, "  ")).toBe("Escribe el nombre del niño.");
    expect(validatePersonalization(name, "Maximiliano Andrés")).toBe(
      "Usa como máximo 12 caracteres.",
    );
    expect(validatePersonalization(name, " Sofía ")).toBeNull();
  });

  it("un extra sin personalización no se valida", () => {
    expect(validatePersonalization({ personalization: null }, "")).toBeNull();
  });
});

describe("precio según la opción", () => {
  it("marca la opción más barata cuando los precios varían", () => {
    const desk = {
      variants: [
        variant({ option: "Madera natural", price: 119990 }),
        variant({ option: "Blanco", price: 89990 }),
      ],
    };
    expect(pricesVary(desk)).toBe(true);
    expect(cheapestOption(desk)).toBe("Blanco");
  });

  it("no marca nada si todas cuestan lo mismo o falta precio", () => {
    const same = { variants: [variant({ option: "Azul" }), variant({ option: "Rojo" })] };
    expect(pricesVary(same)).toBe(false);
    expect(cheapestOption(same)).toBeNull();
    const pending = {
      variants: [variant({ option: "Azul", price: null }), variant({ option: "Rojo" })],
    };
    expect(cheapestOption(pending)).toBeNull();
  });
});

describe("fotos según la variante elegida", () => {
  const photo = (src: string, extra: { maskSrc?: string; variantSku?: string } = {}) => ({
    src,
    alt: src,
    width: 800,
    height: 800,
    maskSrc: extra.maskSrc ?? null,
    variantSku: extra.variantSku ?? null,
  });
  const general = photo("/mesa.webp", { maskSrc: "/m.png" });
  const blue = photo("/mesa-azul.webp", { variantSku: "MESA-AZUL" });
  const images = [general, blue];
  const azul = { sku: "MESA-AZUL", swatch: "#2f5fb3" };
  const verde = { sku: "MESA-VERDE", swatch: "#4caf6a" };

  it("encuentra la foto propia de la variante", () => {
    expect(variantPhotoIndex(images, "MESA-AZUL")).toBe(1);
    expect(variantPhotoIndex(images, "MESA-VERDE")).toBe(-1);
    expect(variantPhotoIndex(images, null)).toBe(-1);
  });

  it("la galería muestra solo las fotos de la variante, o solo las generales si no tiene", () => {
    const blue2 = photo("/mesa-azul-2.webp", { variantSku: "MESA-AZUL" });
    const all = [general, blue, blue2];
    expect(galleryPhotos(all, "MESA-AZUL")).toEqual([blue, blue2]);
    expect(galleryPhotos(all, "MESA-VERDE")).toEqual([general]);
    expect(galleryPhotos(all, null)).toEqual([general]);
    // Sin fotos generales, antes que dejar la galería vacía se muestran todas.
    expect(galleryPhotos([blue], "MESA-VERDE")).toEqual([blue]);
  });

  it("pinta la foto general solo si el color no tiene foto propia", () => {
    expect(photoTint(images, general, verde)).toEqual({ color: "#4caf6a", maskSrc: "/m.png" });
    expect(photoTint(images, general, azul)).toBeNull();
  });

  it("no pinta sin zona, sin color reconocido ni la foto real de una variante", () => {
    expect(photoTint(images, blue, verde)).toBeNull();
    expect(photoTint(images, photo("/x.webp"), verde)).toBeNull();
    expect(photoTint(images, general, { sku: "MESA-X", swatch: null })).toBeNull();
    expect(photoTint(images, general, null)).toBeNull();
    expect(photoTint(images, null, verde)).toBeNull();
  });

  describe("foto sin zona marcada en un producto por color", () => {
    const plain = photo("/estante.webp");

    it("no pinta y avisa que la foto es referencial en Blanco", () => {
      expect(photoTint([plain], plain, verde)).toBeNull();
      expect(referencePhotoNote("Color", plain)).toBe("Imagen referencial en color Blanco");
      expect(referencePhotoNote("Color", plain)).toBe(REFERENCE_PHOTO_NOTE);
    });

    it("sin nota si la foto se pinta, es la foto propia de un color o no se elige por color", () => {
      expect(referencePhotoNote("Color", general)).toBeNull();
      expect(referencePhotoNote("Color", blue)).toBeNull();
      expect(referencePhotoNote("Tamaño", plain)).toBeNull();
      expect(referencePhotoNote(null, plain)).toBeNull();
      expect(referencePhotoNote("Color", null)).toBeNull();
    });
  });
});
