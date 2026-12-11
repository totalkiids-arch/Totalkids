import { Router } from "express";

import type { PrismaClient } from "../lib/prisma.js";
import { methodNotAllowed } from "../middleware/method-not-allowed.js";
import { listPublicBanners } from "../services/admin-config/banners.js";
import { getPurchaseStatus } from "../services/admin-config/purchases.js";
import { getStoreTheme } from "../services/admin-config/shipping.js";
import { listPublicWorks } from "../services/works/works.js";

/**
 * Lecturas públicas de la tienda que se configuran en el panel (LN-16, RF-28):
 * la plantilla activa, si las compras en línea están habilitadas, los banners de la portada (solo activos y vigentes) y
 * los trabajos realizados (solo activos con al menos una foto).
 * Sin sesión; el límite global por IP ya aplica.
 */
export function storeRouter(prisma: PrismaClient): Router {
  const router = Router();

  router
    .route("/store-theme")
    .get(async (_req, res) => {
      res.json(await getStoreTheme(prisma));
    })
    .all(methodNotAllowed("GET"));

  router
    .route("/store-purchases")
    .get(async (_req, res) => {
      res.json(await getPurchaseStatus(prisma));
    })
    .all(methodNotAllowed("GET"));

  router
    .route("/banners")
    .get(async (_req, res) => {
      res.json(await listPublicBanners(prisma));
    })
    .all(methodNotAllowed("GET"));

  router
    .route("/works")
    .get(async (_req, res) => {
      res.json(await listPublicWorks(prisma));
    })
    .all(methodNotAllowed("GET"));

  return router;
}
