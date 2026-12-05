import type { ExternalSource } from "../../../generated/prisma/enums.js";
import { clicInnovaAdapter } from "./clic-innova.js";
import { montessoriKidsAdapter } from "./montessori-kids.js";
import type { Adapter } from "./types.js";

/** Adaptadores disponibles. Mobiland y Bracace llegan en la tarea 4 del plan. */
export const ADAPTERS: Partial<Record<ExternalSource, Adapter>> = {
  montessori_kids: montessoriKidsAdapter,
  clic_innova: clicInnovaAdapter,
};

export type { Adapter } from "./types.js";
