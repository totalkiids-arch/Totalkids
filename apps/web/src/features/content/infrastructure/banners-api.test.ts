import { describe, expect, it } from "vitest";

import { toStoreBanners } from "./banners-api";

describe("banners-api", () => {
  it("en la portada descarta destinos no internos y tolera respuestas inesperadas", () => {
    const items = [
      { id: "1", title: "Uno", text: "T", href: "/catalogo", sortOrder: 1 },
      { id: "2", title: "Dos", text: "T", href: "https://otro.cl", sortOrder: 2 },
    ];
    expect(toStoreBanners({ items }).map((b) => b.id)).toEqual(["1"]);
    expect(toStoreBanners({ nada: true })).toEqual([]);
  });
});
