"use server";

import { headers } from "next/headers";

import { recordPageView } from "../container";

/** Suma una vista de la página de la tienda que se está mostrando (y la visita, si empieza una). */
export async function recordPageViewAction(path: string, visit = false): Promise<void> {
  if (typeof path !== "string") return;
  await recordPageView(path, (await headers()).get("user-agent"), visit === true);
}
