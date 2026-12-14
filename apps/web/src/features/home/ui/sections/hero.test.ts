import { describe, expect, it } from "vitest";

import { formatSlidePrice, type HomeSlide } from "../../domain/home-slide";
import { heroSlideFrom } from "./hero";

const product = {
  id: "p1",
  slug: "mesa-montessori",
  name: "Mesa Montessori",
  summary: "Pino natural.",
  price: 129_990,
  compareAtPrice: 149_990,
  priceVaries: true,
  onSale: true,
  image: { src: "/uploads/products/m.webp", alt: "Mesa", width: 800, height: 600 },
  visible: true,
};
const slide: HomeSlide = {
  id: "s1",
  sortOrder: 1,
  active: true,
  eyebrow: "Nuevo",
  title: null,
  highlight: null,
  body: null,
  primaryLabel: null,
  primaryHref: null,
  secondaryLabel: null,
  secondaryHref: null,
  bubble: null,
  tint: "verde",
  illustration: "jirafa",
  image: null,
  product,
};

describe("heroSlideFrom con producto", () => {
  it("vacíos: datos del producto, precio en la tarjeta y botón a la ficha", () => {
    const hero = heroSlideFrom(slide);
    expect(hero.title).toBe("Mesa Montessori");
    expect(hero.highlight).toBe(`Desde ${formatSlidePrice(129_990)}`);
    expect(hero.strike).toBe(formatSlidePrice(149_990));
    expect(hero.body).toBe("Pino natural.");
    expect(hero.primary).toEqual({ href: "/producto/mesa-montessori", label: "Ver producto" });
    expect(hero.photo?.src).toBe("/uploads/products/m.webp");
    expect(hero.Scene).toBeUndefined();
  });

  it("textos y foto propios reemplazan a los del producto", () => {
    const hero = heroSlideFrom({
      ...slide,
      title: "Recién llegada",
      body: "Ven a verla.",
      primaryLabel: "La quiero",
      image: { src: "/uploads/home/x.webp", alt: "Sala", width: 1200, height: 900 },
    });
    expect(hero).toMatchObject({ title: "Recién llegada", body: "Ven a verla." });
    expect(hero.primary.label).toBe("La quiero");
    expect(hero.photo?.src).toBe("/uploads/home/x.webp");
  });

  it("sin precio ni foto: «Consultar precio» y el animalito", () => {
    const hero = heroSlideFrom({
      ...slide,
      product: { ...product, price: null, compareAtPrice: null, onSale: false, image: null },
    });
    expect(hero.highlight).toBe("Consultar precio");
    expect(hero.strike).toBeUndefined();
    expect(hero.Scene).toBeDefined();
  });

  it("eslogan: sin cambios", () => {
    const hero = heroSlideFrom({
      ...slide,
      product: null,
      title: "Muebles",
      highlight: "nuevos",
      body: "Texto.",
      primaryLabel: "Ver catálogo",
      primaryHref: "/catalogo",
    });
    expect(hero).toMatchObject({ title: "Muebles", highlight: "nuevos" });
    expect(hero.primary).toEqual({ href: "/catalogo", label: "Ver catálogo" });
    expect(hero.strike).toBeUndefined();
  });
});
