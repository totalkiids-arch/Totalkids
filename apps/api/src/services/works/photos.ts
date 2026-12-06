import type { Prisma } from "../../generated/prisma/client.js";
import { errors } from "../../lib/errors.js";
import type { PrismaClient } from "../../lib/prisma.js";
import { writeAudit, type Actor } from "../audit.js";
import type { UploadedMedia } from "../images/upload.js";
import { WORK_PHOTOS_MAX, type WorkPhotoUploadFields } from "./schemas.js";
import {
  lockWork,
  photoOrder,
  removeFiles,
  toPhotoDto,
  WORK_MESSAGES,
  type DeleteDeps,
  type WorkPhotoDto,
} from "./works.js";

/**
 * Fotos y videos de un trabajo realizado (hasta 8, con texto alternativo obligatorio).
 * Mismo flujo que las imágenes de producto (LN-12): el archivo llega validado
 * por sus bytes, se guarda en la carpeta "works" del almacenamiento y luego se
 * registra la fila; si la fila falla, se borra el archivo.
 */

type Tx = Prisma.TransactionClient;

export const PHOTO_MESSAGES = {
  notFound: "Esa foto ya no existe.",
  limit: `Un trabajo admite hasta ${String(WORK_PHOTOS_MAX)} fotos. Elimina una antes de subir otra.`,
  reorder: "Envía todas las fotos del trabajo, una vez cada una, en el nuevo orden.",
} as const;

function limitReached(): never {
  throw errors.validation("Los datos enviados no son válidos", {
    issues: [{ location: "body", path: "file", message: PHOTO_MESSAGES.limit }],
  });
}

export async function addWorkPhoto(
  { prisma, storage, logger }: DeleteDeps & { prisma: Pick<PrismaClient, "work"> },
  workId: string,
  file: UploadedMedia,
  fields: WorkPhotoUploadFields,
  actor: Actor,
  requestId?: string,
): Promise<WorkPhotoDto> {
  // Antes de guardar el archivo: el trabajo existe y aún tiene cupo.
  const work = await prisma.work.findUnique({
    where: { id: workId },
    select: { _count: { select: { photos: true } } },
  });
  if (!work) throw errors.notFound(WORK_MESSAGES.notFound);
  if (work._count.photos >= WORK_PHOTOS_MAX) limitReached();

  const stored = await storage.save(file, "works");
  try {
    return await prisma.$transaction(async (tx) => {
      const work = await lockWork(tx, workId);
      const count = await tx.workPhoto.count({ where: { workId } });
      if (count >= WORK_PHOTOS_MAX) limitReached();
      const last = await tx.workPhoto.aggregate({ where: { workId }, _max: { sortOrder: true } });
      const photo = await tx.workPhoto.create({
        data: {
          workId,
          kind: file.kind,
          url: stored.url,
          alt: fields.alt,
          width: file.detected.width,
          height: file.detected.height,
          sortOrder: (last._max.sortOrder ?? -1) + 1,
        },
      });
      await writeAudit(
        tx,
        actor,
        {
          action: "work_photo.created",
          resourceType: "work",
          resourceId: workId,
          details: {
            title: work.title,
            photoId: photo.id,
            kind: photo.kind,
            url: photo.url,
            alt: photo.alt,
            format: file.detected.format,
            bytes: file.bytes.length,
          },
        },
        requestId,
      );
      return toPhotoDto(photo);
    });
  } catch (err) {
    await storage.delete(stored.key).catch((cleanupError: unknown) => {
      logger.warn({ err: cleanupError, key: stored.key }, "No se pudo borrar la foto huérfana");
    });
    throw err;
  }
}

async function findPhoto(tx: Tx, workId: string, photoId: string) {
  const photo = await tx.workPhoto.findFirst({ where: { id: photoId, workId } });
  if (!photo) throw errors.notFound(PHOTO_MESSAGES.notFound);
  return photo;
}

export function updateWorkPhoto(
  prisma: Pick<PrismaClient, "$transaction">,
  workId: string,
  photoId: string,
  alt: string,
  actor: Actor,
  requestId?: string,
): Promise<WorkPhotoDto> {
  return prisma.$transaction(async (tx) => {
    const work = await lockWork(tx, workId);
    const before = await findPhoto(tx, workId, photoId);
    if (before.alt === alt) return toPhotoDto(before);
    const photo = await tx.workPhoto.update({ where: { id: photoId }, data: { alt } });
    await writeAudit(
      tx,
      actor,
      {
        action: "work_photo.updated",
        resourceType: "work",
        resourceId: workId,
        details: {
          title: work.title,
          photoId,
          changes: { alt: { before: before.alt, after: alt } },
        },
      },
      requestId,
    );
    return toPhotoDto(photo);
  });
}

/** Nuevo orden: la lista trae todas las fotos del trabajo, una vez cada una. */
export function reorderWorkPhotos(
  prisma: Pick<PrismaClient, "$transaction">,
  workId: string,
  photoIds: string[],
  actor: Actor,
  requestId?: string,
): Promise<WorkPhotoDto[]> {
  return prisma.$transaction(async (tx) => {
    const work = await lockWork(tx, workId);
    const current = await tx.workPhoto.findMany({ where: { workId }, orderBy: photoOrder });
    const sameSet =
      photoIds.length === current.length &&
      new Set(photoIds).size === photoIds.length &&
      current.every((photo) => photoIds.includes(photo.id));
    if (!sameSet) {
      throw errors.validation("Los datos enviados no son válidos", {
        issues: [{ location: "body", path: "photoIds", message: PHOTO_MESSAGES.reorder }],
      });
    }
    for (const [index, id] of photoIds.entries()) {
      await tx.workPhoto.update({ where: { id }, data: { sortOrder: index } });
    }
    await writeAudit(
      tx,
      actor,
      {
        action: "work_photo.reordered",
        resourceType: "work",
        resourceId: workId,
        details: {
          title: work.title,
          before: current.map((photo) => photo.id),
          after: photoIds,
        },
      },
      requestId,
    );
    const photos = await tx.workPhoto.findMany({ where: { workId }, orderBy: photoOrder });
    return photos.map(toPhotoDto);
  });
}

/** Borra la fila y después el archivo. Un trabajo sin fotos deja de verse en la tienda. */
export async function deleteWorkPhoto(
  { prisma, storage, logger }: DeleteDeps,
  workId: string,
  photoId: string,
  actor: Actor,
  requestId?: string,
): Promise<void> {
  const url = await prisma.$transaction(async (tx) => {
    const work = await lockWork(tx, workId);
    const photo = await findPhoto(tx, workId, photoId);
    await tx.workPhoto.delete({ where: { id: photoId } });
    await writeAudit(
      tx,
      actor,
      {
        action: "work_photo.deleted",
        resourceType: "work",
        resourceId: workId,
        details: { title: work.title, photoId, url: photo.url, alt: photo.alt },
      },
      requestId,
    );
    return photo.url;
  });
  await removeFiles(storage, logger, [url]);
}
