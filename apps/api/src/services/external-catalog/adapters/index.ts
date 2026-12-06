import type { ExternalSource } from "../../../generated/prisma/enums.js";
import { bracaceAdapter } from "./bracace.js";
import { clicInnovaAdapter } from "./clic-innova.js";
import { mobilandAdapter } from "./mobiland.js";
import { montessoriKidsAdapter } from "./montessori-kids.js";
import type { Adapter } from "./types.js";

/** Un adaptador por sitio del catálogo externo Línea JUNJI. */
export const ADAPTERS: Partial<Record<ExternalSource, Adapter>> = {
  montessori_kids: montessoriKidsAdapter,
  clic_innova: clicInnovaAdapter,
  mobiland: mobilandAdapter,
  bracace: bracaceAdapter,
};

export type { Adapter } from "./types.js";
