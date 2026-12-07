import { describe, expect, it } from "vitest";

import { mapMoosListing, mapMoosProduct } from "../src/services/external-catalog/adapters/moos.js";
import { mapShopifyProducts } from "../src/services/external-catalog/adapters/shopify.js";
import { mapWooProducts } from "../src/services/external-catalog/adapters/woocommerce.js";
import { cleanScraped } from "../src/services/external-catalog/sources.js";

// Sitios de hogar del catálogo externo (Monchy, Kids Space, Crella y Moos), con
// respuestas de ejemplo inventadas: sin red.

const woo = (overrides: Record<string, unknown> = {}) => ({
  id: 790,
  name: "Silla evolutiva &#8211; Montessori",
  permalink: "https://monchy.cl/producto/silla-evolutiva/",
  sku: "",
  short_description: "<p>Crece con tu hijo.</p>",
  description: "<p>Madera de pino.</p><p>Dimensiones: Alto: 100 cm</p>",
  prices: { price: "109990", currency_code: "CLP", currency_minor_unit: 0, price_range: null },
  images: [
    { src: "https://monchy.cl/wp-content/uploads/a.jpg" },
    { src: "https://monchy.cl/b.jpg" },
  ],
  categories: [{ name: "Muebles infantiles", slug: "muebles-infantiles" }],
  attributes: [{ name: "Edad", terms: [{ name: "2-4 años" }, { name: "4-6 años" }] }],
  dimensions: { length: "60", width: "60", height: "100" },
  ...overrides,
});

describe("WooCommerce (Monchy, Kids Space)", () => {
  it("lee descripción con párrafos, todas las fotos, atributos, medidas y precio", () => {
    const [item] = mapWooProducts([woo()]);
    expect(item).toEqual({
      externalId: "790",
      url: "https://monchy.cl/producto/silla-evolutiva/",
      name: "Silla evolutiva – Montessori",
      originCategory: "Muebles infantiles",
      sku: null,
      price: 109990,
      priceNote: null,
      dimensions: "Alto 100 cm · Ancho 60 cm · Largo 60 cm",
      imageUrl: "https://monchy.cl/wp-content/uploads/a.jpg",
      images: ["https://monchy.cl/wp-content/uploads/a.jpg", "https://monchy.cl/b.jpg"],
      description: "Crece con tu hijo.\n\nMadera de pino.\nDimensiones: Alto: 100 cm",
      details: [{ label: "Edad", value: "2-4 años, 4-6 años" }],
    });
  });

  it("variable: el menor precio con «Desde»; deja fuera lo que no es mueble", () => {
    const items = mapWooProducts(
      [
        woo({
          prices: {
            price: "50000",
            currency_code: "CLP",
            currency_minor_unit: 0,
            price_range: { min_amount: "45000", max_amount: "90000" },
          },
        }),
        woo({ id: 2, categories: [{ name: "Textil", slug: "textil" }] }),
        woo({
          id: 3,
          categories: [
            { name: "Textil", slug: "textil" },
            { name: "Camas", slug: "camas" },
          ],
        }),
      ],
      ["textil"],
    );
    expect(items.map((i) => [i.externalId, i.price, i.priceNote])).toEqual([
      ["790", 45000, "Desde (varias opciones)"],
      ["3", 109990, null],
    ]);
    expect(mapWooProducts({ code: "rest_no_route" })).toEqual([]);
  });

  it("al limpiar: solo fotos https, máximo 12, sin repetir; detalles vacíos fuera", () => {
    const images = Array.from({ length: 15 }, (_, i) => `https://monchy.cl/${String(i)}.jpg`);
    const { products } = cleanScraped("monchy", [
      {
        ...mapWooProducts([woo()])[0],
        images: ["http://monchy.cl/inseguro.jpg", ...images, images[0]],
        details: [
          { label: "Color", value: "" },
          { label: "Edad", value: "3+" },
        ],
      },
    ]);
    expect(products[0]?.images).toHaveLength(12);
    expect(products[0]?.imageUrl).toBe("https://monchy.cl/wp-content/uploads/a.jpg");
    expect(products[0]?.images).not.toContain("http://monchy.cl/inseguro.jpg");
    expect(products[0]?.details).toEqual([{ label: "Edad", value: "3+" }]);
  });
});

describe("Shopify (Crella)", () => {
  it("todas las fotos, la descripción y las opciones (sin «Title»)", () => {
    const [item] = mapShopifyProducts("https://www.crella.cl", {
      products: [
        {
          id: 5,
          handle: "mesa-reni",
          title: "Mesa sensorial Reni",
          body_html: "<p>Para jugar.</p>",
          product_type: "Mesa Infantil",
          options: [
            { name: "Color", values: ["Menta", "Uva"] },
            { name: "Title", values: ["Default Title"] },
          ],
          variants: [{ price: "96700.00" }],
          images: [
            { src: "https://cdn.shopify.com/1.png" },
            { src: "https://cdn.shopify.com/2.png" },
          ],
        },
      ],
    });
    expect(item).toMatchObject({
      url: "https://www.crella.cl/products/mesa-reni",
      price: 96700,
      images: ["https://cdn.shopify.com/1.png", "https://cdn.shopify.com/2.png"],
      description: "Para jugar.",
      details: [{ label: "Color", value: "Menta, Uva" }],
    });
  });
});

describe("Jumpseller (Moos)", () => {
  it("el listado entrega cada ficha una vez", () => {
    const html = `
      <a href="/comoda-luna" class="product-block__anchor"></a>
      <a href="/comoda-luna" class="product-block__name"></a>
      <a href="/librero-sol" class="product-block__anchor"></a>`;
    expect(mapMoosListing(html)).toEqual([
      "https://www.moos.cl/comoda-luna",
      "https://www.moos.cl/librero-sol",
    ]);
  });

  it("la ficha: descripción del bloque con saltos, galería original y rango de precio", () => {
    const img = (id: string, file: string) =>
      `https://cdnx.jumpseller.com/moos-deco/image/${id}/${file}`;
    const html = `
      <script type="application/ld+json">${JSON.stringify({
        "@type": "Product",
        name: "Cómoda Luna",
        category: "Muebles",
        description: "Texto&amp;nbsp;pegado",
        image: `${img("1", "A.jpeg")}?99`,
        offers: { lowPrice: "229000.0", highPrice: "549000.0", priceCurrency: "CLP" },
      })}</script>
      <img src="${img("1", "A.jpeg")}?99"><img src="${img("1", "resize/366/366")}?99">
      <img src="${img("2", "B.png")}?99">
      <div class="product-page__body"><p>Línea 1<br>Línea 2</p></div>
      </div>`;
    expect(mapMoosProduct("https://www.moos.cl/comoda-luna", html)).toEqual({
      externalId: "comoda-luna",
      url: "https://www.moos.cl/comoda-luna",
      name: "Cómoda Luna",
      originCategory: "Muebles",
      sku: null,
      price: 229000,
      priceNote: "Desde (varias opciones)",
      dimensions: null,
      imageUrl: img("1", "A.jpeg"),
      images: [img("1", "A.jpeg"), img("2", "B.png")],
      description: "Línea 1\nLínea 2",
      details: [],
    });
    expect(mapMoosProduct("https://www.moos.cl/x", "<p>sin datos</p>")).toBeNull();
  });
});
