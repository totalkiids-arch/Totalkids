import type { ClientLogo, Prisma } from "../../generated/prisma/client.js";
import { errors } from "../../lib/errors.js";
import type { PrismaClient } from "../../lib/prisma.js";
import { Issues } from "../admin-catalog/common.js";
import { writeAudit, type Actor } from "../audit.js";
import type { UploadedImage } from "../images/upload.js";
import { removeFiles, type DeleteDeps } from "../works/works.js";
import { CLIENT_LOGOS_MAX, CLIENT_ORDER_MAX, type UpdateClientInput } from "./schemas.js";

/**
 * «Nuestros clientes» (panel «Portada», solo Administrador): logos de las
 * instituciones que compran a Total Kids. La tienda los lee en GET /home-content.
 * Los archivos van a la carpeta "clients" del almacenamiento; los 9 logos que
 * venían en el código apuntan a la carpeta pública de la tienda y nunca se borran
 * del disco (keyFromUrl no los reconoce).
 */

type Tx = Prisma.TransactionClient;

export const CLIENT_MESSAGES = {
  notFound: "Ese cliente ya no existe.",
  limit: `«Nuestros clientes» admite hasta ${String(CLIENT_LOGOS_MAX)} logos. Elimina uno antes de agregar otro.`,
} as const;

export interface ClientLogoDto {
  id: string;
  name: string;
  sortOrder: number;
  active: boolean;
  image: { url: string; alt: string; width: number | null; height: number | null };
  updatedAt: string;
}

export function toClientDto(row: ClientLogo): ClientLogoDto {
  return {
    id: row.id,
    name: row.name,
    sortOrder: row.sortOrder,
    active: row.active,
    image: { url: row.imageUrl, alt: row.name, width: row.imageWidth, height: row.imageHeight },
    updatedAt: row.updatedAt.toISOString(),
  };
}

const clientOrder = [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }];

type Db = Pick<PrismaClient, "clientLogo"> | Tx;

/** Tienda: los logos activos, por orden. */
export async function listPublicClients(db: Db): Promise<ClientLogoDto[]> {
  const rows = await db.clientLogo.findMany({
    where: { active: true },
    orderBy: clientOrder,
    take: CLIENT_LOGOS_MAX,
  });
  return rows.map(toClientDto);
}

/** Panel: todos, también los ocultos. */
export async function listAdminClients(db: Db): Promise<{ items: ClientLogoDto[] }> {
  const rows = await db.clientLogo.findMany({ orderBy: clientOrder });
  return { items: rows.map(toClientDto) };
}

async function lockClient(tx: Tx, id: string): Promise<ClientLogo> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "client_logos" WHERE "id" = ${id}::uuid FOR UPDATE`;
  const row = rows.length ? await tx.clientLogo.findUnique({ where: { id } }) : null;
  if (!row) throw errors.notFound(CLIENT_MESSAGES.notFound);
  return row;
}

/** Agrega un cliente con su logo; queda visible y al final de la fila. */
export async function createClient(
  { prisma, storage, logger }: DeleteDeps,
  name: string,
  file: UploadedImage,
  actor: Actor,
  requestId?: string,
): Promise<ClientLogoDto> {
  const stored = await storage.save(file, "clients");
  try {
    return await prisma.$transaction(async (tx) => {
      // Un alta a la vez: el tope no se pasa por carreras.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('totalkids:client_logos'))`;
      if ((await tx.clientLogo.count()) >= CLIENT_LOGOS_MAX) {
        const issues = new Issues();
        issues.add("form", CLIENT_MESSAGES.limit);
        issues.throwIfAny();
      }
      const last = await tx.clientLogo.aggregate({ _max: { sortOrder: true } });
      const row = await tx.clientLogo.create({
        data: {
          name,
          sortOrder: Math.min(CLIENT_ORDER_MAX, (last._max.sortOrder ?? 0) + 1),
          imageUrl: stored.url,
          imageWidth: file.detected.width,
          imageHeight: file.detected.height,
        },
      });
      await writeAudit(
        tx,
        actor,
        {
          action: "client_logo.created",
          resourceType: "client_logo",
          resourceId: row.id,
          details: { name: row.name },
        },
        requestId,
      );
      return toClientDto(row);
    });
  } catch (err) {
    await removeFiles(storage, logger, [stored.url]);
    throw err;
  }
}

const AUDITED = ["name", "sortOrder", "active"] as const;

/** Cambia el nombre, el orden o si se muestra. */
export async function updateClient(
  prisma: Pick<PrismaClient, "$transaction">,
  id: string,
  input: UpdateClientInput,
  actor: Actor,
  requestId?: string,
): Promise<ClientLogoDto> {
  return prisma.$transaction(async (tx) => {
    const before = await lockClient(tx, id);
    const row = await tx.clientLogo.update({ where: { id }, data: input });
    const changes: Record<string, { before: unknown; after: unknown }> = {};
    for (const key of AUDITED) {
      if (input[key] !== undefined && input[key] !== before[key]) {
        changes[key] = { before: before[key], after: row[key] };
      }
    }
    if (Object.keys(changes).length > 0) {
      const onlyActive = Object.keys(changes).length === 1 && "active" in changes;
      await writeAudit(
        tx,
        actor,
        {
          action: onlyActive
            ? row.active
              ? "client_logo.activated"
              : "client_logo.deactivated"
            : "client_logo.updated",
          resourceType: "client_logo",
          resourceId: id,
          details: { name: row.name, changes } as Prisma.InputJsonValue,
        },
        requestId,
      );
    }
    return toClientDto(row);
  });
}

/** Elimina el cliente y su logo del almacenamiento. */
export async function deleteClient(
  { prisma, storage, logger }: DeleteDeps,
  id: string,
  actor: Actor,
  requestId?: string,
): Promise<void> {
  const url = await prisma.$transaction(async (tx) => {
    const row = await lockClient(tx, id);
    await tx.clientLogo.delete({ where: { id } });
    await writeAudit(
      tx,
      actor,
      {
        action: "client_logo.deleted",
        resourceType: "client_logo",
        resourceId: id,
        details: { name: row.name },
      },
      requestId,
    );
    return row.imageUrl;
  });
  await removeFiles(storage, logger, [url]);
}

/** Reemplaza el logo; el anterior se borra del almacenamiento. */
export async function setClientImage(
  { prisma, storage, logger }: DeleteDeps,
  id: string,
  file: UploadedImage,
  actor: Actor,
  requestId?: string,
): Promise<ClientLogoDto> {
  const stored = await storage.save(file, "clients");
  try {
    const { dto, previous } = await prisma.$transaction(async (tx) => {
      const before = await lockClient(tx, id);
      const row = await tx.clientLogo.update({
        where: { id },
        data: {
          imageUrl: stored.url,
          imageWidth: file.detected.width,
          imageHeight: file.detected.height,
        },
      });
      await writeAudit(
        tx,
        actor,
        {
          action: "client_logo.image_saved",
          resourceType: "client_logo",
          resourceId: id,
          details: { name: row.name },
        },
        requestId,
      );
      return { dto: toClientDto(row), previous: before.imageUrl };
    });
    await removeFiles(storage, logger, [previous]);
    return dto;
  } catch (err) {
    await removeFiles(storage, logger, [stored.url]);
    throw err;
  }
}
