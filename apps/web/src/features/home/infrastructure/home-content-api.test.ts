import { describe, expect, it } from "vitest";

import { PANEL_MESSAGES } from "@/shared/lib/panel-errors";

import { toAdminClients, toAdminHome, toHomeContent, toProductOptions } from "./home-content-api";

const API = "http://api:4000";
const slide = {
  id: "0195f3a0-0000-7000-8000-000000000001",
  sortOrder: 1,
  active: true,
  eyebrow: "Novedades",
  title: "Muebles que invitan a",
  highlight: "aprender jugando",
  body: "Mesas y libreros.",
  primaryLabel: "Ver catálogo",
  primaryHref: "/catalogo",
  secondaryLabel: null,
  secondaryHref: null,
  bubble: "¡Hola!",
  tint: "verde",
  illustration: "jirafa",
  image: { url: `${API}/uploads/home/a.webp`, alt: "Sala", width: 800, height: 600 },
  product: null,
  updatedAt: "2026-12-13T10:00:00.000Z",
};

describe("home-content-api", () => {
  it("lee las diapositivas y el mapa; las fotos se sirven por /uploads", () => {
    const home = toHomeContent({ slides: [slide], showWorkshopMap: false }, API);
    expect(home?.showWorkshopMap).toBe(false);
    expect(home?.slides[0]).toMatchObject({ tint: "verde", illustration: "jirafa" });
    expect(home?.slides[0]?.image?.src).toBe("/uploads/home/a.webp");
  });

  it("un destino externo no se publica y un color desconocido usa el amarillo", () => {
    const odd = {
      ...slide,
      primaryHref: "https://otro.cl",
      secondaryLabel: "Ir",
      secondaryHref: "//x.cl",
      tint: "fucsia",
    };
    const home = toHomeContent({ slides: [odd], showWorkshopMap: true }, API);
    expect(home?.slides[0]).toMatchObject({
      primaryHref: "/catalogo",
      secondaryLabel: null,
      tint: "amarillo",
    });
  });

  it("en la tienda una respuesta rara da null; en el panel, API no disponible", () => {
    expect(toHomeContent({ slides: "x" }, API)).toBeNull();
    expect(() => toAdminHome({}, API)).toThrow(PANEL_MESSAGES.unavailable);
    expect(toAdminHome({ items: [slide], showWorkshopMap: true }, API).slides).toHaveLength(1);
  });

  it("diapositiva de producto: textos null, foto del producto por /uploads", () => {
    const product = {
      id: "0195f3a0-0000-7000-8000-0000000000aa",
      slug: "mesa",
      name: "Mesa",
      summary: null,
      price: 129990,
      compareAtPrice: null,
      priceVaries: false,
      onSale: false,
      image: { url: `${API}/uploads/products/m.webp`, alt: "Mesa", width: 800, height: 600 },
      visible: false,
    };
    const withProduct = {
      ...slide,
      title: null,
      highlight: null,
      body: null,
      primaryLabel: null,
      primaryHref: null,
      image: null,
      product,
    };
    const home = toHomeContent({ slides: [withProduct], showWorkshopMap: true }, API);
    expect(home?.slides[0]).toMatchObject({ title: null, primaryHref: null });
    expect(home?.slides[0]?.product?.image?.src).toBe("/uploads/products/m.webp");
    expect(home?.slides[0]?.product?.visible).toBe(false);
    // Sin `visible` (tienda) cuenta como visible.
    const { visible: _omit, ...storeProduct } = product;
    const store = { ...withProduct, product: storeProduct };
    expect(
      toHomeContent({ slides: [store], showWorkshopMap: true }, API)?.slides[0]?.product?.visible,
    ).toBe(true);
  });

  it("logos de clientes: los subidos por /uploads, los de origen tal cual, los raros se omiten", () => {
    const client = (id: string, url: string) => ({
      id,
      name: `Cliente ${id}`,
      sortOrder: 1,
      active: true,
      image: { url, alt: `Cliente ${id}`, width: 300, height: 120 },
      updatedAt: "2026-12-14T10:00:00.000Z",
    });
    const home = toHomeContent(
      {
        slides: [],
        showWorkshopMap: true,
        clients: [
          client("a", `${API}/uploads/clients/a.webp`),
          client("b", "/clientes/angol.webp"),
          { id: "c" },
        ],
      },
      API,
    );
    expect(home?.clients?.map((c) => c.image.src)).toEqual([
      "/uploads/clients/a.webp",
      "/clientes/angol.webp",
    ]);
    // Una API sin el campo deja los logos de siempre (null).
    expect(toHomeContent({ slides: [], showWorkshopMap: true }, API)?.clients).toBeNull();
    expect(toAdminClients({ items: [client("a", "/clientes/x.webp")] }, API)).toHaveLength(1);
    expect(() => toAdminClients({}, API)).toThrow(PANEL_MESSAGES.unavailable);
  });

  it("opciones de producto del buscador del panel", () => {
    const options = toProductOptions({
      items: [
        { id: "p1", name: "Mesa", status: "active", price: 129990, category: { name: "Mesas" } },
        { id: "p2", name: "Silla", status: "draft", price: null, category: { name: "Sillas" } },
      ],
    });
    expect(options).toEqual([
      { id: "p1", name: "Mesa", categoryName: "Mesas", price: 129990, published: true },
      { id: "p2", name: "Silla", categoryName: "Sillas", price: null, published: false },
    ]);
    expect(() => toProductOptions({})).toThrow(PANEL_MESSAGES.unavailable);
  });
});
