import { Router } from "express";
import { z } from "zod";

import type { PrismaClient } from "../lib/prisma.js";
import { validated } from "../lib/validation.js";
import { methodNotAllowed } from "../middleware/method-not-allowed.js";
import { requireRole } from "../middleware/panel-auth.js";
import { createRateLimiter } from "../middleware/rate-limit.js";
import {
  buildPageViewsReport,
  buildTopProducts,
  monitoringQuery,
  recordPageView,
  resolveMonitoringPeriod,
} from "../services/monitoring/page-views.js";

const MINUTE = 60_000;

/** `visit`: es la primera página de la pestaña (lo decide el navegador, sin cookies). */
const pageViewBody = z.object({ path: z.string().max(400), visit: z.boolean().optional() });

/**
 * Registro de vistas de la tienda (público, con CSRF: lo llama el servidor de
 * Next.js) y su lectura en el panel. Se debe montar ANTES de `requirePanel`:
 * la ruta pública no lleva sesión.
 */
export function pageViewsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router
    .route("/page-views")
    .post(
      // Una navegación normal no se acerca a esto; corta a quien infle el conteo.
      createRateLimiter({ name: "page-views", windowMs: MINUTE, limit: 60 }),
      validated({ body: pageViewBody }, async ({ body }, _req, res) => {
        await recordPageView(prisma, body.path, new Date(), body.visit === true);
        res.status(204).end();
      }),
    )
    .all(methodNotAllowed("POST"));

  return router;
}

/** Monitoreo del panel: solo Administrador, como los reportes. Montado detrás de `requirePanel`. */
export function adminMonitoringRouter(prisma: PrismaClient): Router {
  const router = Router();

  router
    .route("/admin/monitoring/page-views")
    .get(
      requireRole("admin"),
      validated({ query: monitoringQuery }, async ({ query }, _req, res) => {
        res.json(await buildPageViewsReport(prisma, resolveMonitoringPeriod(query)));
      }),
    )
    .all(methodNotAllowed("GET"));

  router
    .route("/admin/monitoring/top-products")
    .get(
      requireRole("admin"),
      validated({ query: monitoringQuery }, async ({ query }, _req, res) => {
        res.json(await buildTopProducts(prisma, resolveMonitoringPeriod(query)));
      }),
    )
    .all(methodNotAllowed("GET"));

  return router;
}
