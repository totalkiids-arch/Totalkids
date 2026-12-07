import { Router } from "express";

import type { PrismaClient } from "../lib/prisma.js";
import { validated } from "../lib/validation.js";
import { methodNotAllowed } from "../middleware/method-not-allowed.js";
import { requireRole } from "../middleware/panel-auth.js";
import { actorOf } from "../services/audit.js";
import {
  externalListQuery,
  externalParams,
  externalStatusBody,
  getExternalProduct,
  listExternalProducts,
  setExternalStatus,
} from "../services/external-catalog/admin.js";
import { createDraftFromExternal } from "../services/external-catalog/draft.js";
import {
  externalSyncBody,
  requestExternalSync,
} from "../services/external-catalog/sync-requests.js";

/**
 * Catálogo externo Línea JUNJI (muebles de otros fabricantes como referencia).
 * Solo Administrador, como el resto del catálogo. Montado detrás de `requirePanel`.
 */
export function adminExternalCatalogRouter(prisma: PrismaClient): Router {
  const router = Router();
  const admin = requireRole("admin");

  router
    .route("/admin/external-products")
    .get(
      admin,
      validated({ query: externalListQuery }, async ({ query }, _req, res) => {
        res.json(await listExternalProducts(prisma, query));
      }),
    )
    .all(methodNotAllowed("GET"));

  // Antes de «:id»: si no, «sync» se tomaría como un id.
  router
    .route("/admin/external-products/sync")
    .post(
      admin,
      validated({ body: externalSyncBody }, async ({ body }, req, res) => {
        res
          .status(202)
          .json(await requestExternalSync(prisma, body.source, actorOf(req.panel), String(req.id)));
      }),
    )
    .all(methodNotAllowed("POST"));

  router
    .route("/admin/external-products/:id")
    .get(
      admin,
      validated({ params: externalParams }, async ({ params }, _req, res) => {
        res.json(await getExternalProduct(prisma, params.id));
      }),
    )
    .patch(
      admin,
      validated(
        { params: externalParams, body: externalStatusBody },
        async ({ params, body }, req, res) => {
          res.json(
            await setExternalStatus(
              prisma,
              params.id,
              body.status,
              actorOf(req.panel),
              String(req.id),
            ),
          );
        },
      ),
    )
    .all(methodNotAllowed("GET", "PATCH"));

  router
    .route("/admin/external-products/:id/draft")
    .post(
      admin,
      validated({ params: externalParams }, async ({ params }, req, res) => {
        res
          .status(201)
          .json(
            await createDraftFromExternal(prisma, params.id, actorOf(req.panel), String(req.id)),
          );
      }),
    )
    .all(methodNotAllowed("POST"));

  return router;
}
