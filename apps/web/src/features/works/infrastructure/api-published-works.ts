import "server-only";

import { randomUUID } from "node:crypto";

import { serverEnv } from "@/shared/config/server-env";
import { apiFetch } from "@/shared/infrastructure/api-client";

import type { PublishedWorks } from "../application/ports";
import { HOME_WORKS_LIMIT } from "../domain/work";
import { toStoreWorks } from "./works-api";

/**
 * Trabajos realizados del inicio desde la API pública (GET /works, sin sesión).
 * Se guardan 60 s con la etiqueta STORE_WORKS_TAG, que el panel invalida en
 * cada cambio. Si la API no responde, el carrusel del inicio queda solo con sus diapositivas fijas.
 */
export const STORE_WORKS_TAG = "tienda-trabajos";

export const apiPublishedWorks: PublishedWorks = {
  async list() {
    try {
      const response = await apiFetch("/api/v1/works", {
        requestId: randomUUID(),
        timeoutMs: 2000,
        cache: "force-cache",
        next: { revalidate: 60, tags: [STORE_WORKS_TAG] },
      });
      if (!response.ok) return [];
      return toStoreWorks(await response.json(), serverEnv.API_URL, HOME_WORKS_LIMIT);
    } catch {
      return [];
    }
  },
};
