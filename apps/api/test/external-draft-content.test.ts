import { describe, expect, it } from "vitest";

import {
  COPIED_LIMIT,
  copiedShare,
  DRAFT_DESCRIPTION,
  draftLeadTime,
  draftOptions,
  isDraftDescription,
} from "../src/services/external-catalog/draft-content.js";

describe("borrador desde el catálogo externo", () => {
  it("una variante por color (preferido sobre el tamaño), sin repetir y con mayúscula", () => {
    expect(
      draftOptions([
        { label: "tamaño", value: "Plaza, plaza 1/2" },
        { label: "Colores", value: "Blanco, gris, Natural, blanco" },
      ]),
    ).toEqual({
      optionName: "Color",
      values: [
        { label: "Blanco", color: "Blanco", size: null },
        { label: "Gris", color: "Gris", size: null },
        { label: "Natural", color: "Natural", size: null },
      ],
    });
  });

  it("sin color usa el tamaño; con un solo valor o sin opciones, una sola variante", () => {
    expect(draftOptions([{ label: "Tamaño", value: "1 plaza, 2 plazas" }]).optionName).toBe(
      "Tamaño",
    );
    expect(draftOptions([{ label: "Color", value: "Menta" }]).values).toEqual([]);
    expect(draftOptions([{ label: "Edad", value: "2-4 años, 4-6 años" }]).optionName).toBeNull();
  });

  it("lee el plazo de fabricación de la descripción", () => {
    expect(draftLeadTime("TIEMPO DE FABRICACIÓN: 20 a 25 DÍAS HÁBILES\nMueble…")).toBe(
      "20 a 25 días hábiles",
    );
    expect(draftLeadTime("Sin plazo")).toBeNull();
    expect(draftLeadTime(null)).toBeNull();
  });

  it("reconoce el texto provisional, también el de versiones anteriores", () => {
    expect(isDraftDescription(DRAFT_DESCRIPTION)).toBe(true);
    expect(
      isDraftDescription("Borrador creado desde el catálogo externo Línea JUNJI. Antes de…"),
    ).toBe(true);
    expect(isDraftDescription("Mesa de pino hecha en Temuco.")).toBe(false);
  });

  it("detecta una descripción copiada aunque se cambie alguna palabra, no una propia", () => {
    const original =
      "Mueble organizador de madera, está diseñado para fomentar el método Montessori en los espacios de niños y niñas. Su objetivo es fomentar la libertad de movimiento y proporcionar espacios de almacenamiento adecuados para que los niños mantengan sus pertenencias organizadas.";
    const retocada = original
      .replace("Mueble organizador", "Organizador")
      .replace("niñas", "niñas pequeñas");
    const propia =
      "Organizador bajo de pino con cajas de mimbre: los niños alcanzan solos sus juguetes y aprenden a guardarlos. Lo fabricamos en nuestro taller y lo puedes pedir en tres largos.";
    expect(copiedShare(retocada, original)).toBeGreaterThanOrEqual(COPIED_LIMIT);
    expect(copiedShare(propia, original)).toBeLessThan(COPIED_LIMIT);
    expect(copiedShare(propia, null)).toBe(0);
  });
});
