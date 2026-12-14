import { describe, expect, it } from "vitest";

import { toDraft, type SlideFormValues } from "./slide-draft";

const slogan: SlideFormValues = {
  productId: "",
  eyebrow: "Novedades",
  title: "Muebles",
  highlight: "nuevos",
  body: "Texto.",
  primaryLabel: "Ver",
  primaryHref: "/catalogo",
  secondaryLabel: "",
  secondaryHref: "",
  bubble: "",
  tint: "amarillo",
  illustration: "jirafa",
  order: "1",
  active: true,
};

describe("toDraft", () => {
  it("eslogan: los textos siguen siendo obligatorios", () => {
    expect(toDraft({ ...slogan, title: " " })).toEqual({ errors: { title: "Escribe el título." } });
    expect(toDraft(slogan)).toMatchObject({ draft: { productId: null, title: "Muebles" } });
  });

  it("producto: textos vacíos = null; destacado y destino no se envían", () => {
    const result = toDraft({
      ...slogan,
      productId: "0195f3a0-0000-7000-8000-0000000000aa",
      title: "",
      highlight: "ignorado",
      body: "",
      primaryLabel: "",
      primaryHref: "no-valida",
    });
    expect(result).toMatchObject({
      draft: {
        productId: "0195f3a0-0000-7000-8000-0000000000aa",
        title: null,
        highlight: null,
        body: null,
        primaryLabel: null,
        primaryHref: null,
      },
    });
  });
});
