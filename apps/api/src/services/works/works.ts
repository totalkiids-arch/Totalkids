import type { Prisma, Work, WorkMediaKind, WorkPhoto } from "../../generated/prisma/client.js";
import { errors } from "../../lib/errors.js";
import type { PrismaClient } from "../../lib/prisma.js";
import { changedFields, Issues } from "../admin-catalog/common.js";
import { writeAudit, type Actor } from "../audit.js";
import type { ImageStorage } from "../images/storage.js";
import {
  WORK_COMMUNE_MAX,
  WORK_DESCRIPTION_MAX,
  WORK_ORDER_MAX,
  WORK_ORDER_MIN,
  WORK_TITLE_MAX,
  type CreateWorkInput,
  type UpdateWorkInput,
} from "./schemas.js";

/**
 * Trabajos realizados (panel, solo Administrador; tienda en GET /works). Mismas
 * reglas y textos que `apps/web/src/features/works/domain/work.ts`:
 *
 * - Título obligatorio (hasta 80), descripción (hasta 300) y comuna (hasta 60)
 *   opcionales, con los espacios de más colapsados; "" se guarda como null.
 * - Orden entero de 1 a 99 (puede repetirse; desempata el título).
 * - De 0 a 8 fotos (photos.ts). La tienda solo muestra los activos con al
 *   menos una foto.
 * - Se eliminan de verdad, con sus fotos y archivos; para ocultar, desactivar.
 * - Todo cambio queda en audit_log con resourceType "work" (área «contenido»).
 */

export const WORK_MESSAGES = {
  notFound: "Ese trabajo ya no existe.",
} as const;

type Tx = Prisma.TransactionClient;
type WorkWithPhotos = Work & { photos: WorkPhoto[] };

const squash = (text: string) => text.replace(/\s+/g, " ").trim();
const optional = (text: string | null | undefined) => {
  if (text === undefined) return undefined;
  const value = text === null ? "" : squash(text);
  return value === "" ? null : value;
};

export const photoOrder: Prisma.WorkPhotoOrderByWithRelationInput[] = [
  { sortOrder: "asc" },
  { createdAt: "asc" },
];

export interface WorkPhotoDto {
  id: string;
  /** Foto o video. Los videos no traen medidas (width y height null). */
  kind: WorkMediaKind;
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
  sortOrder: number;
}

export interface AdminWorkDto {
  id: string;
  title: string;
  description: string | null;
  commune: string | null;
  sortOrder: number;
  active: boolean;
  /** Lo ve hoy la tienda: activo y con al menos una foto. */
  visible: boolean;
  photoCount: number;
  photos: WorkPhotoDto[];
  createdAt: string;
  updatedAt: string;
}

export const toPhotoDto = (p: WorkPhoto): WorkPhotoDto => ({
  id: p.id,
  kind: p.kind,
  url: p.url,
  alt: p.alt,
  width: p.width,
  height: p.height,
  sortOrder: p.sortOrder,
});

export function toWorkDto(w: WorkWithPhotos): AdminWorkDto {
  return {
    id: w.id,
    title: w.title,
    description: w.description,
    commune: w.commune,
    sortOrder: w.sortOrder,
    active: w.active,
    visible: w.active && w.photos.length > 0,
    photoCount: w.photos.length,
    photos: w.photos.map(toPhotoDto),
    createdAt: w.createdAt.toISOString(),
    updatedAt: w.updatedAt.toISOString(),
  };
}

const byOrder = (a: Work, b: Work) =>
  a.sortOrder - b.sortOrder || a.title.localeCompare(b.title, "es") || a.id.localeCompare(b.id);

/** Todos, por orden de aparición y luego por título. */
export async function listAdminWorks(
  db: Pick<PrismaClient, "work">,
): Promise<{ items: AdminWorkDto[] }> {
  const works = await db.work.findMany({ include: { photos: { orderBy: photoOrder } } });
  return { items: works.sort(byOrder).map(toWorkDto) };
}

export async function getAdminWork(
  db: Pick<PrismaClient, "work">,
  id: string,
): Promise<AdminWorkDto> {
  const work = await db.work.findUnique({
    where: { id },
    include: { photos: { orderBy: photoOrder } },
  });
  if (!work) throw errors.notFound(WORK_MESSAGES.notFound);
  return toWorkDto(work);
}

export interface PublicWorkDto {
  id: string;
  title: string;
  description: string | null;
  commune: string | null;
  photos: {
    kind: WorkMediaKind;
    url: string;
    alt: string;
    width: number | null;
    height: number | null;
  }[];
}

/** Para el inicio: activos con al menos una foto, en su orden. Sin datos internos. */
export async function listPublicWorks(
  db: Pick<PrismaClient, "work">,
): Promise<{ items: PublicWorkDto[] }> {
  const works = await db.work.findMany({
    where: { active: true, photos: { some: {} } },
    include: { photos: { orderBy: photoOrder } },
  });
  return {
    items: works.sort(byOrder).map((w) => ({
      id: w.id,
      title: w.title,
      description: w.description,
      commune: w.commune,
      photos: w.photos.map((p) => ({
        kind: p.kind,
        url: p.url,
        alt: p.alt,
        width: p.width,
        height: p.height,
      })),
    })),
  };
}

interface WorkDraft {
  title: string;
  description: string | null;
  commune: string | null;
  sortOrder: number;
  active: boolean;
}

function checkDraft(d: WorkDraft, issues: Issues): void {
  if (d.title === "") issues.add("title", "Escribe el título del trabajo.");
  else if (d.title.length > WORK_TITLE_MAX) {
    issues.add("title", `Usa ${String(WORK_TITLE_MAX)} caracteres o menos.`);
  }
  if (d.description && d.description.length > WORK_DESCRIPTION_MAX) {
    issues.add("description", `Usa ${String(WORK_DESCRIPTION_MAX)} caracteres o menos.`);
  }
  if (d.commune && d.commune.length > WORK_COMMUNE_MAX) {
    issues.add("commune", `Usa ${String(WORK_COMMUNE_MAX)} caracteres o menos.`);
  }
  if (d.sortOrder < WORK_ORDER_MIN || d.sortOrder > WORK_ORDER_MAX) {
    issues.add(
      "sortOrder",
      `El orden debe ser un número entero entre ${String(WORK_ORDER_MIN)} y ${String(WORK_ORDER_MAX)}.`,
    );
  }
}

const auditOf = (d: WorkDraft) => ({ ...d });

export async function createWork(
  prisma: Pick<PrismaClient, "$transaction">,
  input: CreateWorkInput,
  actor: Actor,
  requestId?: string,
): Promise<AdminWorkDto> {
  const draft: WorkDraft = {
    title: squash(input.title),
    description: optional(input.description) ?? null,
    commune: optional(input.commune) ?? null,
    sortOrder: input.sortOrder,
    active: input.active ?? true,
  };
  const issues = new Issues();
  checkDraft(draft, issues);
  issues.throwIfAny();
  return prisma.$transaction(async (tx) => {
    const work = await tx.work.create({ data: draft, include: { photos: true } });
    await writeAudit(
      tx,
      actor,
      {
        action: "work.created",
        resourceType: "work",
        resourceId: work.id,
        details: auditOf(draft),
      },
      requestId,
    );
    return toWorkDto(work);
  });
}

/** Bloquea el trabajo para que los cambios (y las fotos) no se pisen. */
export async function lockWork(tx: Tx, id: string): Promise<Work> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "works" WHERE "id" = ${id}::uuid FOR UPDATE`;
  const work = rows.length ? await tx.work.findUnique({ where: { id } }) : null;
  if (!work) throw errors.notFound(WORK_MESSAGES.notFound);
  return work;
}

async function loadDto(tx: Tx, id: string): Promise<AdminWorkDto> {
  const work = await tx.work.findUniqueOrThrow({
    where: { id },
    include: { photos: { orderBy: photoOrder } },
  });
  return toWorkDto(work);
}

export function updateWork(
  prisma: Pick<PrismaClient, "$transaction">,
  id: string,
  input: UpdateWorkInput,
  actor: Actor,
  requestId?: string,
): Promise<AdminWorkDto> {
  return prisma.$transaction(async (tx) => {
    const existing = await lockWork(tx, id);
    const before: WorkDraft = {
      title: existing.title,
      description: existing.description,
      commune: existing.commune,
      sortOrder: existing.sortOrder,
      active: existing.active,
    };
    const description = optional(input.description);
    const commune = optional(input.commune);
    const next: WorkDraft = {
      title: input.title === undefined ? before.title : squash(input.title),
      description: description === undefined ? before.description : description,
      commune: commune === undefined ? before.commune : commune,
      sortOrder: input.sortOrder ?? before.sortOrder,
      active: input.active ?? before.active,
    };
    const issues = new Issues();
    checkDraft(next, issues);
    issues.throwIfAny();

    const changes = changedFields(auditOf(before), auditOf(next), [
      "title",
      "description",
      "commune",
      "sortOrder",
      "active",
    ]);
    if (Object.keys(changes).length === 0) return loadDto(tx, id);
    await tx.work.update({ where: { id }, data: next });
    const onlyActive = Object.keys(changes).length === 1 && "active" in changes;
    await writeAudit(
      tx,
      actor,
      {
        action: onlyActive ? (next.active ? "work.activated" : "work.deactivated") : "work.updated",
        resourceType: "work",
        resourceId: id,
        details: { title: next.title, changes } as Prisma.InputJsonValue,
      },
      requestId,
    );
    return loadDto(tx, id);
  });
}

/**
 * Nuevo orden de aparición: la lista trae todos los trabajos, una vez cada uno.
 * Quedan numerados 1, 2, 3… (el último se queda en 99 si hubiera más).
 */
export function reorderWorks(
  prisma: Pick<PrismaClient, "$transaction">,
  workIds: string[],
  actor: Actor,
  requestId?: string,
): Promise<{ items: AdminWorkDto[] }> {
  return prisma.$transaction(async (tx) => {
    // Bloquea la tabla de trabajos (filas) para que dos reordenamientos no se crucen.
    await tx.$queryRaw`SELECT "id" FROM "works" FOR UPDATE`;
    const current = (await tx.work.findMany()).sort(byOrder);
    const sameSet =
      workIds.length === current.length &&
      new Set(workIds).size === workIds.length &&
      current.every((work) => workIds.includes(work.id));
    if (!sameSet) {
      throw errors.validation("Los datos enviados no son válidos", {
        issues: [
          {
            location: "body",
            path: "workIds",
            message: "Envía todos los trabajos, una vez cada uno, en el nuevo orden.",
          },
        ],
      });
    }
    for (const [index, id] of workIds.entries()) {
      await tx.work.update({
        where: { id },
        data: { sortOrder: Math.min(index + 1, WORK_ORDER_MAX) },
      });
    }
    await writeAudit(
      tx,
      actor,
      {
        action: "work.reordered",
        resourceType: "work",
        // El orden afecta a todos: se registra sobre el primero de la lista nueva.
        resourceId: workIds[0] ?? "",
        details: {
          title: current.find((work) => work.id === workIds[0])?.title ?? "",
          before: current.map((work) => work.id),
          after: workIds,
        },
      },
      requestId,
    );
    const works = await tx.work.findMany({ include: { photos: { orderBy: photoOrder } } });
    return { items: works.sort(byOrder).map(toWorkDto) };
  });
}

export interface DeleteDeps {
  prisma: Pick<PrismaClient, "$transaction">;
  storage: ImageStorage;
  logger: { warn: (details: object, message: string) => void };
}

/** Elimina el trabajo con sus fotos (cascada) y después borra los archivos. */
export async function deleteWork(
  { prisma, storage, logger }: DeleteDeps,
  id: string,
  actor: Actor,
  requestId?: string,
): Promise<void> {
  const urls = await prisma.$transaction(async (tx) => {
    const work = await lockWork(tx, id);
    const photos = await tx.workPhoto.findMany({ where: { workId: id }, orderBy: photoOrder });
    await tx.work.delete({ where: { id } });
    await writeAudit(
      tx,
      actor,
      {
        action: "work.deleted",
        resourceType: "work",
        resourceId: id,
        details: {
          title: work.title,
          commune: work.commune,
          photos: photos.map((photo) => photo.url),
        },
      },
      requestId,
    );
    return photos.map((photo) => photo.url);
  });
  await removeFiles(storage, logger, urls);
}

/** Borra los archivos de este almacenamiento; un fallo solo se avisa en el log. */
export async function removeFiles(
  storage: ImageStorage,
  logger: DeleteDeps["logger"],
  urls: string[],
): Promise<void> {
  for (const url of urls) {
    const key = storage.keyFromUrl(url);
    if (!key) continue;
    await storage.delete(key).catch((err: unknown) => {
      logger.warn({ err, key }, "No se pudo borrar el archivo de la foto");
    });
  }
}
