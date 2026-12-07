import { describe, expect, it, vi } from "vitest";

import {
  junjiUrlsFromSitemap,
  mapClicInnovaPage,
} from "../src/services/external-catalog/adapters/clic-innova.js";
import { mapShopifyProducts } from "../src/services/external-catalog/adapters/montessori-kids.js";
import {
  createPoliteFetcher,
  retryAfterMs,
  SourceBlockedError,
  SourceFetchError,
  USER_AGENT,
} from "../src/services/external-catalog/fetcher.js";
import { parseDimensions, sentenceCase, toClp } from "../src/services/external-catalog/parse.js";
import { parseRobots } from "../src/services/external-catalog/robots.js";

// Lectura de sitios del catálogo externo JUNJI, sin red: robots.txt, el lector
// cuidadoso y los adaptadores con páginas de ejemplo (datos inventados).

describe("robots.txt", () => {
  const robots = `
# comentario
User-agent: *
Disallow: /admin/
Disallow: /*?order=
Allow: /admin/publico$

User-agent: GPTBot
User-agent: TotalKidsCatalogo
Disallow: /privado
`;

  it("usa el grupo con nuestro nombre si existe", () => {
    const rules = parseRobots(robots, "TotalKidsCatalogo");
    expect(rules.isAllowed("/privado/x")).toBe(false);
    expect(rules.isAllowed("/admin/x")).toBe(true);
  });

  it("si no, el de «*»: gana la regla más larga y admite * y $", () => {
    const rules = parseRobots(robots, "OtroLector");
    expect(rules.isAllowed("/admin/pedidos")).toBe(false);
    expect(rules.isAllowed("/admin/publico")).toBe(true);
    expect(rules.isAllowed("/admin/publico/x")).toBe(false);
    expect(rules.isAllowed("/catalogo?order=precio")).toBe(false);
    expect(rules.isAllowed("/producto/silla-junji")).toBe(true);
  });

  it("un Disallow vacío no prohíbe nada", () => {
    expect(parseRobots("User-agent: *\nDisallow:\n", "x").isAllowed("/todo")).toBe(true);
  });
});

describe("lector cuidadoso", () => {
  const ok = (body: string, url: string, status = 200, headers: Record<string, string> = {}) => {
    const response = new Response(body, { status, headers });
    Object.defineProperty(response, "url", { value: url });
    return response;
  };

  function setup(routes: Record<string, () => Response>) {
    const calls: string[] = [];
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      calls.push(url);
      expect((init?.headers as Record<string, string>)["User-Agent"]).toBe(USER_AGENT);
      const route = routes[url];
      return Promise.resolve(route ? route() : ok("", url, 404));
    });
    const sleep = vi.fn(async () => Promise.resolve());
    let clock = 0;
    const fetcher = createPoliteFetcher({
      fetch: fetchMock as unknown as typeof fetch,
      sleep,
      now: () => (clock += 100),
    });
    return { fetcher, calls, sleep };
  }

  it("lee robots.txt una vez y espera entre páginas del mismo sitio", async () => {
    const { fetcher, calls, sleep } = setup({
      "https://a.cl/robots.txt": () =>
        ok("User-agent: *\nDisallow: /privado", "https://a.cl/robots.txt"),
      "https://a.cl/uno": () => ok("uno", "https://a.cl/uno"),
      "https://a.cl/dos": () => ok("dos", "https://a.cl/dos"),
    });
    expect(await fetcher.text("https://a.cl/uno")).toBe("uno");
    expect(await fetcher.text("https://a.cl/dos")).toBe("dos");
    expect(calls).toEqual(["https://a.cl/robots.txt", "https://a.cl/uno", "https://a.cl/dos"]);
    expect(sleep).toHaveBeenCalledTimes(2);
    await expect(fetcher.text("https://a.cl/privado/x")).rejects.toBeInstanceOf(SourceBlockedError);
  });

  it("se detiene ante bloqueos y verificaciones anti-bots, y no acepta http ni otro sitio", async () => {
    const { fetcher } = setup({
      "https://a.cl/robots.txt": () => ok("", "https://a.cl/robots.txt", 404),
      "https://a.cl/prohibido": () => ok("", "https://a.cl/prohibido", 403),
      "https://a.cl/reto": () =>
        ok("<title>Verifying your connection...</title>", "https://a.cl/reto"),
      "https://a.cl/salta": () => ok("x", "https://otro.cl/x"),
      "https://b.cl/robots.txt": () => ok("", "https://b.cl/robots.txt", 403),
    });
    await expect(fetcher.text("https://a.cl/prohibido")).rejects.toBeInstanceOf(SourceBlockedError);
    await expect(fetcher.text("https://a.cl/reto")).rejects.toBeInstanceOf(SourceBlockedError);
    await expect(fetcher.text("https://a.cl/salta")).rejects.toBeInstanceOf(SourceFetchError);
    await expect(fetcher.text("http://a.cl/x")).rejects.toBeInstanceOf(SourceFetchError);
    await expect(fetcher.text("https://b.cl/x")).rejects.toBeInstanceOf(SourceBlockedError);
  });

  it("ante «demasiadas solicitudes» espera y reintenta una sola vez", async () => {
    let tries = 0;
    const { fetcher, calls } = setup({
      "https://a.cl/robots.txt": () => ok("", "https://a.cl/robots.txt", 404),
      "https://a.cl/x": () =>
        (tries += 1) === 1
          ? ok("", "https://a.cl/x", 429, { "retry-after": "5" })
          : ok("listo", "https://a.cl/x"),
      "https://a.cl/siempre": () => ok("", "https://a.cl/siempre", 429),
    });
    expect(await fetcher.text("https://a.cl/x")).toBe("listo");
    await expect(fetcher.text("https://a.cl/siempre")).rejects.toBeInstanceOf(SourceBlockedError);
    expect(calls.filter((c) => c.endsWith("/siempre"))).toHaveLength(2);
    expect(retryAfterMs("5")).toBe(5000);
    expect(retryAfterMs(null)).toBe(30_000);
    expect(retryAfterMs("3600")).toBeNull();
  });
});

describe("lectura de fichas", () => {
  it("medidas, nombres y precios", () => {
    expect(parseDimensions("Algo.MEDIDAS:ALTO: 50 CMANCHO: 1.0 MTRPROFUNDIDAD: 40 CM")).toBe(
      "Alto 50 cm · Ancho 1.0 mtr · Profundidad 40 cm",
    );
    expect(parseDimensions("sin medidas")).toBeNull();
    expect(sentenceCase("CUNA ALTA NORMADA JUNJI")).toBe("Cuna alta normada JUNJI");
    expect(sentenceCase("Silla Junji")).toBe("Silla Junji");
    expect([toClp("78200.0"), toClp(64990), toClp("0"), toClp("abc")]).toEqual([
      78200,
      64990,
      null,
      null,
    ]);
  });

  it("Montessori Kids: solo lo JUNJI, con el menor precio y aviso si hay varias opciones", () => {
    const items = mapShopifyProducts({
      products: [
        {
          id: 101,
          handle: "silla-ejemplo-junji",
          title: "Silla ejemplo JUNJI",
          body_html: "<p>Medidas:</p><p>Alto: 46 cm</p>",
          product_type: "Sillas",
          tags: ["sala", "junji"],
          variants: [{ price: "36990.00", sku: "S-1" }, { price: "39990.00" }],
          images: [{ src: "https://cdn.shopify.com/foto.jpg" }],
        },
        { id: 102, handle: "torre", title: "Torre de aprendizaje", tags: [], variants: [] },
      ],
    });
    expect(items).toEqual([
      {
        externalId: "101",
        url: "https://montessorikidschile.cl/products/silla-ejemplo-junji",
        name: "Silla ejemplo JUNJI",
        originCategory: "Sillas",
        sku: "S-1",
        price: 36990,
        priceNote: "Desde (varias opciones)",
        dimensions: "Alto 46 cm",
        imageUrl: "https://cdn.shopify.com/foto.jpg",
        images: ["https://cdn.shopify.com/foto.jpg"],
        description: "Medidas:\nAlto: 46 cm",
        details: [],
      },
    ]);
    expect(mapShopifyProducts(null)).toEqual([]);
  });

  it("Clic Innova: fichas JUNJI del mapa del sitio, sin inglés ni categorías", () => {
    const xml = [
      "https://www.clicinnova.cl/mesa-ejemplo-junji",
      "https://www.clicinnova.cl/en/mesa-ejemplo-junji",
      "https://www.clicinnova.cl/mobiliario/silla-junji",
      "https://www.clicinnova.cl/cama-de-casa",
      "https://otro.cl/mesa-junji",
    ]
      .map((u) => `<url><loc>${u}</loc></url>`)
      .join("");
    expect(junjiUrlsFromSitemap(`<urlset>${xml}</urlset>`)).toEqual([
      "https://www.clicinnova.cl/mesa-ejemplo-junji",
    ]);
  });

  it("Clic Innova: nombre, precio, foto y medidas desde el bloque de datos de la ficha", () => {
    const html = `<html><head><script type="application/ld+json">${JSON.stringify({
      "@context": "http://schema.org/",
      "@type": "Product",
      name: "MESA EJEMPLO JUNJI",
      url: "https://www.clicinnova.cl/mesa-ejemplo-junji",
      image: "https://cdnx.jumpseller.com/foto.png",
      description: "MESA DE EJEMPLO.MEDIDAS:ALTO: 46 CMANCHO: 110 CM",
      category: "MOBILIARIO JUNJI",
      offers: { "@type": "Offer", price: "45000.0", priceCurrency: "CLP" },
    })}</script></head></html>`;
    expect(mapClicInnovaPage(html, "https://www.clicinnova.cl/mesa-ejemplo-junji")).toEqual({
      externalId: "mesa-ejemplo-junji",
      url: "https://www.clicinnova.cl/mesa-ejemplo-junji",
      name: "Mesa ejemplo JUNJI",
      originCategory: "Mobiliario JUNJI",
      sku: null,
      price: 45000,
      dimensions: "Alto 46 cm · Ancho 110 cm",
      imageUrl: "https://cdnx.jumpseller.com/foto.png",
    });
    expect(mapClicInnovaPage("<html>sin datos</html>", "https://www.clicinnova.cl/x")).toBeNull();
  });
});
