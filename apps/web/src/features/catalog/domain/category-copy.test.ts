import { describe, expect, it } from "vitest";

import { CATALOG_LEAD, categoryCopy } from "./category-copy";
import { CATEGORIES } from "./product";

describe("textos de las categorías", () => {
  it("cada categoría de partida tiene texto propio y una descripción para Google de largo útil", () => {
    for (const category of CATEGORIES) {
      const copy = categoryCopy(category);
      expect(copy.intro.length, category.slug).toBeGreaterThan(0);
      expect(copy.lead, category.slug).not.toBe(CATALOG_LEAD);
      // Google corta la meta description cerca de los 160 caracteres.
      expect(copy.description.length, category.slug).toBeGreaterThanOrEqual(70);
      expect(copy.description.length, category.slug).toBeLessThanOrEqual(160);
    }
  });

  it("una categoría nueva del panel recibe un texto genérico con su nombre", () => {
    const copy = categoryCopy({ slug: "juegos-de-patio", label: "Juegos de patio" });
    expect(copy.title).toContain("Juegos de patio");
    expect(copy.description).toContain("Juegos de patio");
    expect(copy.lead).toBe(CATALOG_LEAD);
    expect(copy.intro).toEqual([]);
  });
});
