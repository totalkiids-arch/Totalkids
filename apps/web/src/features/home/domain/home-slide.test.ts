import { describe, expect, it } from "vitest";

import { formatSlidePrice, productPriceLabel, slideHeading, type HomeSlide } from "./home-slide";

const base: HomeSlide = {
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
  tint: "amarillo",
  illustration: null,
  image: null,
  product: {
    id: "p1",
    slug: "mesa",
    name: "Mesa Montessori",
    summary: null,
    price: 129_990,
    compareAtPrice: null,
    priceVaries: true,
    onSale: false,
    image: null,
    visible: true,
  },
};

describe("home-slide", () => {
  it("precio: desde, fijo o por consultar", () => {
    const price = formatSlidePrice(129_990);
    expect(price).toMatch(/^\$129\.990$/);
    expect(productPriceLabel({ price: 129_990, priceVaries: true })).toBe(`Desde ${price}`);
    expect(productPriceLabel({ price: 129_990, priceVaries: false })).toBe(price);
    expect(productPriceLabel({ price: null, priceVaries: false })).toBe("Consultar precio");
  });

  it("título del panel: el propio o el del producto", () => {
    expect(slideHeading(base)).toBe("Mesa Montessori");
    expect(slideHeading({ ...base, title: "Nueva", highlight: "mesa" })).toBe("Nueva mesa");
  });
});
