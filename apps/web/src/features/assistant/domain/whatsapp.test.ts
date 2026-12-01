import { describe, expect, it } from "vitest";

import { whatsappUrl } from "./whatsapp";

describe("whatsappUrl", () => {
  it("acepta el número en cualquier formato y agrega el mensaje", () => {
    for (const n of ["56912345678", "+56 9 1234 5678", "9-1234-5678"]) {
      expect(whatsappUrl(n, "Hola")).toBe("https://wa.me/56912345678?text=Hola");
    }
    expect(whatsappUrl("56912345678")).toContain("text=%C2%A1Hola!%20Vengo");
  });

  it("rechaza lo que no es un número", () => {
    expect(whatsappUrl("[TU NÚMERO]")).toBeNull();
    expect(whatsappUrl("123")).toBeNull();
  });
});
