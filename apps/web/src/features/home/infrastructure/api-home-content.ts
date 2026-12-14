import "server-only";

import { randomUUID } from "node:crypto";

import { serverEnv } from "@/shared/config/server-env";
import { apiFetch } from "@/shared/infrastructure/api-client";

import type { HomeContentSource } from "../application/ports";
import { toHomeContent } from "./home-content-api";

/**
 * Portada desde la API pública (GET /home-content, sin sesión). Se guarda
 * 60 s con la etiqueta HOME_CONTENT_TAG, que el panel invalida en cada cambio.
 * Si la API no responde, null: la portada usa sus diapositivas por defecto.
 */
export const HOME_CONTENT_TAG = "tienda-portada";

export const apiHomeContent: HomeContentSource = {
  async current() {
    try {
      const response = await apiFetch("/api/v1/home-content", {
        requestId: randomUUID(),
        timeoutMs: 2000,
        cache: "force-cache",
        next: { revalidate: 60, tags: [HOME_CONTENT_TAG] },
      });
      if (!response.ok) return null;
      return toHomeContent(await response.json(), serverEnv.API_URL);
    } catch {
      return null;
    }
  },
};
