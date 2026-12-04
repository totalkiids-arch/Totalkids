import { Router } from "express";

import { errors } from "../lib/errors.js";
import { readMultipart } from "../lib/multipart.js";
import type { PrismaClient } from "../lib/prisma.js";
import { validated, type ValidationIssue } from "../lib/validation.js";
import { methodNotAllowed } from "../middleware/method-not-allowed.js";
import { requireRole } from "../middleware/panel-auth.js";
import { actorOf } from "../services/audit.js";
import type { ImageStorage } from "../services/images/storage.js";
import { formText, readMediaFile } from "../services/images/upload.js";
import {
  addWorkPhoto,
  deleteWorkPhoto,
  reorderWorkPhotos,
  updateWorkPhoto,
} from "../services/works/photos.js";
import {
  createWorkBody,
  reorderWorkPhotosBody,
  reorderWorksBody,
  updateWorkBody,
  updateWorkPhotoBody,
  workParams,
  workPhotoParams,
  WORK_MEDIA_FORMAT_NOT_ALLOWED,
  WORK_MEDIA_UPLOAD_MAX_BYTES,
  WORK_VIDEO_MAX_BYTES,
  WORK_VIDEO_TOO_LARGE,
  workPhotoUploadFields,
} from "../services/works/schemas.js";
import {
  createWork,
  deleteWork,
  getAdminWork,
  listAdminWorks,
  reorderWorks,
  updateWork,
} from "../services/works/works.js";

/** Valida la subida de una foto o video: el texto alternativo con zod y el archivo por sus bytes. */
async function parsePhotoUpload(form: FormData) {
  const issues: ValidationIssue[] = [];
  const fields = workPhotoUploadFields.safeParse({ alt: formText(form, "alt") });
  if (!fields.success) {
    for (const issue of fields.error.issues) {
      issues.push({
        location: "body",
        path: issue.path.map(String).join("."),
        message: issue.message,
      });
    }
  }
  const file = await readMediaFile(form, issues, {
    videoMaxBytes: WORK_VIDEO_MAX_BYTES,
    videoTooLarge: WORK_VIDEO_TOO_LARGE,
    formatNotAllowed: WORK_MEDIA_FORMAT_NOT_ALLOWED,
  });
  if (!fields.success || !file) {
    throw errors.validation("Los datos enviados no son válidos", { issues });
  }
  return { fields: fields.data, file };
}

/**
 * Trabajos realizados del panel. Montado después de `requirePanel` en /admin:
 * todo es solo para el Administrador (el Operador no modifica contenido de la
 * tienda, RF-31), también las lecturas. Cada cambio queda en audit_log.
 */
export function adminWorksRouter(prisma: PrismaClient, storage: ImageStorage): Router {
  const router = Router();
  const admin = requireRole("admin");

  router
    .route("/admin/works")
    .get(admin, async (_req, res) => {
      res.json(await listAdminWorks(prisma));
    })
    .post(
      admin,
      validated({ body: createWorkBody }, async ({ body }, req, res) => {
        const work = await createWork(prisma, body, actorOf(req.panel), String(req.id));
        res.status(201).location(`/api/v1/admin/works/${work.id}`).json(work);
      }),
    )
    .all(methodNotAllowed("GET", "POST"));

  // Antes de /:id para que "order" no se tome como identificador.
  router
    .route("/admin/works/order")
    .put(
      admin,
      validated({ body: reorderWorksBody }, async ({ body }, req, res) => {
        res.json(await reorderWorks(prisma, body.workIds, actorOf(req.panel), String(req.id)));
      }),
    )
    .all(methodNotAllowed("PUT"));

  router
    .route("/admin/works/:id")
    .get(
      admin,
      validated({ params: workParams }, async ({ params }, _req, res) => {
        res.json(await getAdminWork(prisma, params.id));
      }),
    )
    .patch(
      admin,
      validated(
        { params: workParams, body: updateWorkBody },
        async ({ params, body }, req, res) => {
          res.json(await updateWork(prisma, params.id, body, actorOf(req.panel), String(req.id)));
        },
      ),
    )
    .delete(
      admin,
      validated({ params: workParams }, async ({ params }, req, res) => {
        await deleteWork(
          { prisma, storage, logger: req.log },
          params.id,
          actorOf(req.panel),
          String(req.id),
        );
        res.status(204).end();
      }),
    )
    .all(methodNotAllowed("GET", "PATCH", "DELETE"));

  // ── Fotos ──
  router
    .route("/admin/works/:id/photos")
    .post(
      admin,
      validated({ params: workParams }, async ({ params }, req, res) => {
        const form = await readMultipart(req, {
          maxBytes: WORK_MEDIA_UPLOAD_MAX_BYTES,
          tooLargeMessage: WORK_VIDEO_TOO_LARGE,
        });
        const { fields, file } = await parsePhotoUpload(form);
        const photo = await addWorkPhoto(
          { prisma, storage, logger: req.log },
          params.id,
          file,
          fields,
          actorOf(req.panel),
          String(req.id),
        );
        res.status(201).json(photo);
      }),
    )
    .all(methodNotAllowed("POST"));

  // Antes de /:photoId para que "order" no se tome como identificador.
  router
    .route("/admin/works/:id/photos/order")
    .put(
      admin,
      validated(
        { params: workParams, body: reorderWorkPhotosBody },
        async ({ params, body }, req, res) => {
          const items = await reorderWorkPhotos(
            prisma,
            params.id,
            body.photoIds,
            actorOf(req.panel),
            String(req.id),
          );
          res.json({ items });
        },
      ),
    )
    .all(methodNotAllowed("PUT"));

  router
    .route("/admin/works/:id/photos/:photoId")
    .patch(
      admin,
      validated(
        { params: workPhotoParams, body: updateWorkPhotoBody },
        async ({ params, body }, req, res) => {
          res.json(
            await updateWorkPhoto(
              prisma,
              params.id,
              params.photoId,
              body.alt,
              actorOf(req.panel),
              String(req.id),
            ),
          );
        },
      ),
    )
    .delete(
      admin,
      validated({ params: workPhotoParams }, async ({ params }, req, res) => {
        await deleteWorkPhoto(
          { prisma, storage, logger: req.log },
          params.id,
          params.photoId,
          actorOf(req.panel),
          String(req.id),
        );
        res.status(204).end();
      }),
    )
    .all(methodNotAllowed("PATCH", "DELETE"));

  return router;
}
