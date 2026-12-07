import { describe, expect, it } from "vitest";

import { ABOUT_HISTORY, ABOUT_TESTIMONIALS, visibleTestimonials } from "./about";

describe("Quiénes somos", () => {
  it("no trae testimonios inventados: la lista parte vacía", () => {
    expect(visibleTestimonials(ABOUT_TESTIMONIALS)).toEqual([]);
  });

  it("solo muestra testimonios con texto y nombre", () => {
    const list = [
      { quote: "Muy buenos muebles.", name: "Ana", role: "Directora" },
      { quote: "  ", name: "Luis" },
      { quote: "Gracias.", name: "" },
    ];
    expect(visibleTestimonials(list)).toEqual([list[0]]);
  });

  it("la historia tiene al menos un párrafo", () => {
    expect(ABOUT_HISTORY.paragraphs.length).toBeGreaterThan(0);
  });
});
