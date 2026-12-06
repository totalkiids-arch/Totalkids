import { describe, expect, it } from "vitest";

import { mapBracaceListing } from "../src/services/external-catalog/adapters/bracace.js";
import { mapMobilandListing } from "../src/services/external-catalog/adapters/mobiland.js";

// Adaptadores de Mobiland y Bracace con listados de ejemplo inventados, sin red.

describe("Mobiland", () => {
  it("lee nombre, precio, foto y enlace de cada producto del listado", () => {
    const product = (slug: string, name: string, price: string) => `
      <div class="product-wrap"><div class="product">
        <figure class="product-media"><a href="/mobiland/paginas/${slug}/index.html">
          <img alt="x" src="https://www.mobiland.cl/mobiland/paginas/${slug}/${slug}.webp"></a></figure>
        <div class="product-details"><h2 class="product-name"> <span>${name}</span> </h2>
        <div class="product-price"><ins class="new-price">${price}</ins></div></div>
      </div></div>`;
    const html = `<main>${product("Silla-ejemplo-1", "Silla ejemplo", "$20.900.-")}${product(
      "Mesa-ejemplo-2",
      "Mesa &aacute;rbol",
      "Consultar",
    )}<div class="product-wrap">sin enlace</div></main>`;
    expect(mapMobilandListing(html)).toEqual([
      {
        externalId: "Silla-ejemplo-1",
        url: "https://www.mobiland.cl/mobiland/paginas/Silla-ejemplo-1/index.html",
        name: "Silla ejemplo",
        originCategory: "Muebles educacionales JUNJI",
        price: 20900,
        imageUrl: "https://www.mobiland.cl/mobiland/paginas/Silla-ejemplo-1/Silla-ejemplo-1.webp",
      },
      expect.objectContaining({ name: "Mesa árbol", price: null }),
    ]);
  });
});

describe("Bracace", () => {
  it("lee los productos (a cotizar) y las páginas siguientes del listado", () => {
    const item = (slug: string, name: string) => `
      <div class="archive-listing product-1 list publish">
        <a href="https://bracace.cl/catalogo/${slug}/"><span class="div-link"></span></a>
        <div class="classic-list-image-wrapper"><div class="pseudo"></div>
        <img src="https://bracace.cl/wp-content/uploads/${slug}.jpg" alt="${name}"></div>
        <div class="product-name">${name}</div></div>`;
    const html = `${item("cuna-ejemplo", "CUNA EJEMPLO")}${item("silla-ejemplo", "SILLA EJEMPLO")}
      <a href="https://bracace.cl/products-category/mobiliario-junji/page/2/">2</a>
      <a href="https://bracace.cl/products-category/mobiliario-junji/page/2/">siguiente</a>
      <a href="https://bracace.cl/products-category/otros/page/2/">otro</a>`;
    const page = mapBracaceListing(html);
    expect(page.items.map((i) => [i.externalId, i.name, i.price, i.priceNote])).toEqual([
      ["cuna-ejemplo", "Cuna ejemplo", null, "A cotizar"],
      ["silla-ejemplo", "Silla ejemplo", null, "A cotizar"],
    ]);
    expect(page.pages).toEqual(["https://bracace.cl/products-category/mobiliario-junji/page/2/"]);
  });
});
