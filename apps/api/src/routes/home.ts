import { Router } from "express";

import { errors } from "../lib/errors.js";
import { readMultipart } from "../lib/multipart.js";
import type { PrismaClient } from "../lib/prisma.js";
import { validated, type ValidationIssue } from "../lib/validation.js";
import { methodNotAllowed } from "../middleware/method-not-allowed.js";
import { requireRole } from "../middleware/panel-auth.js";
import { IMAGE_TOO_LARGE, IMAGE_UPLOAD_MAX_BYTES } from "../services/admin-catalog/schemas.js";
import { actorOf } from "../services/audit.js";
import {
  createSlide,
  deleteSlide,
  getAdminHome,
  getHomeContent,
  removeSlideImage,
  setShowWorkshopMap,
  setSlideImage,
  updateSlide,
} from "../services/home/home.js";
import {
  createSlideBody,
  homeSettingsBody,
  slideImageFields,
  slideParams,
  updateSlideBody,
} from "../services/home/schemas.js";
import type { ImageStorage } from "../services/images/storage.js";
import { formText, readImageFile } from "../services/images/upload.js";

/** Valida la subida de la foto de una diapositiva: el texto alternativo con zod y el archivo por sus bytes. */
async function parseImageUpload(form: FormData) {
  const issues: ValidationIssue[] = [];
  const fields = slideImageFields.safeParse({ alt: formText(form, "alt") ?? "" });
  if (!fields.success) {
    for (const issue of fields.error.issues) {
      issues.push({
        location: "body",
        path: issue.path.map(String).join(".") || "alt",
        message: issue.message,
      });
    }
  }
  const file = await readImageFile(form, issues);
  if (!fields.success || !file) {
    throw errors.validation("Los datos enviados no son válidos", { issues });
  }
  return { alt: fields.data.alt, file };
}

/**
 * Portada editable. `GET /home-content` es público (lo lee la tienda); lo de
 * /admin va montado después de `requirePanel` y es solo del Administrador
 * (el Operador no modifica contenido de la tienda, RF-31).
 */
export function homeRouter(prisma: PrismaClient): Router {
  const router = Router();

  router
    .route("/home-content")
    .get(async (_req, res) => {
      res.json(await getHomeContent(prisma));
    })
    .all(methodNotAllowed("GET"));

  return router;
}

export function adminHomeRouter(prisma: PrismaClient, storage: ImageStorage): Router {
  const router = Router();
  const admin = requireRole("admin");

  router
    .route("/admin/home-slides")
    .get(admin, async (_req, res) => {
      res.json(await getAdminHome(prisma));
    })
    .post(
      admin,
      validated({ body: createSlideBody }, async ({ body }, req, res) => {
        const slide = await createSlide(prisma, body, actorOf(req.panel), String(req.id));
        res.status(201).location(`/api/v1/admin/home-slides/${slide.id}`).json(slide);
      }),
    )
    .all(methodNotAllowed("GET", "POST"));

  router
    .route("/admin/home-slides/:id")
    .patch(
      admin,
      validated(
        { params: slideParams, body: updateSlideBody },
        async ({ params, body }, req, res) => {
          res.json(await updateSlide(prisma, params.id, body, actorOf(req.panel), String(req.id)));
        },
      ),
    )
    .delete(
      admin,
      validated({ params: slideParams }, async ({ params }, req, res) => {
        await deleteSlide(
          { prisma, storage, logger: req.log },
          params.id,
          actorOf(req.panel),
          String(req.id),
        );
        res.status(204).end();
      }),
    )
    .all(methodNotAllowed("PATCH", "DELETE"));

  router
    .route("/admin/home-slides/:id/image")
    .put(
      admin,
      validated({ params: slideParams }, async ({ params }, req, res) => {
        const form = await readMultipart(req, {
          maxBytes: IMAGE_UPLOAD_MAX_BYTES,
          tooLargeMessage: IMAGE_TOO_LARGE,
        });
        const { alt, file } = await parseImageUpload(form);
        res.json(
          await setSlideImage(
            { prisma, storage, logger: req.log },
            params.id,
            file,
            alt,
            actorOf(req.panel),
            String(req.id),
          ),
        );
      }),
    )
    .delete(
      admin,
      validated({ params: slideParams }, async ({ params }, req, res) => {
        res.json(
          await removeSlideImage(
            { prisma, storage, logger: req.log },
            params.id,
            actorOf(req.panel),
            String(req.id),
          ),
        );
      }),
    )
    .all(methodNotAllowed("PUT", "DELETE"));

  router
    .route("/admin/home-settings")
    .put(
      admin,
      validated({ body: homeSettingsBody }, async ({ body }, req, res) => {
        res.json(
          await setShowWorkshopMap(
            prisma,
            body.showWorkshopMap,
            actorOf(req.panel),
            String(req.id),
          ),
        );
      }),
    )
    .all(methodNotAllowed("PUT"));

  return router;
}
