import type { ExternalSource } from "../../../generated/prisma/enums.js";
import { bracaceAdapter } from "./bracace.js";
import { clicInnovaAdapter } from "./clic-innova.js";
import { mobilandAdapter } from "./mobiland.js";
import { montessoriKidsAdapter } from "./montessori-kids.js";
import { moosAdapter } from "./moos.js";
import { shopifyAdapter } from "./shopify.js";
import type { Adapter } from "./types.js";
import { wooCommerceAdapter } from "./woocommerce.js";

/** Categorías que no son muebles en las tiendas WooCommerce (por slug). */
const NOT_FURNITURE = ["decoraciones", "textil", "colchones", "descargables", "pizarras"];

/** Un adaptador por sitio del catálogo externo (Línea JUNJI y hogar). */
export const ADAPTERS: Partial<Record<ExternalSource, Adapter>> = {
  montessori_kids: montessoriKidsAdapter,
  clic_innova: clicInnovaAdapter,
  mobiland: mobilandAdapter,
  bracace: bracaceAdapter,
  monchy: wooCommerceAdapter("monchy", "https://monchy.cl", NOT_FURNITURE),
  crella: shopifyAdapter(
    "crella",
    "https://www.crella.cl",
    (p) => !/gift ?card|tarjeta de regalo/i.test(`${String(p.product_type)} ${String(p.title)}`),
  ),
  moos: moosAdapter,
  kids_space: wooCommerceAdapter("kids_space", "https://kidsspace.cl", NOT_FURNITURE),
};

export type { Adapter } from "./types.js";
