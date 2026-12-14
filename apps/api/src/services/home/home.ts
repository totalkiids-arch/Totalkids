import type { HomeSlide, Prisma } from "../../generated/prisma/client.js";
import { errors } from "../../lib/errors.js";
import type { PrismaClient } from "../../lib/prisma.js";
import { Issues } from "../admin-catalog/common.js";
import { writeAudit, type Actor } from "../audit.js";
import type { UploadedImage } from "../images/upload.js";
import { removeFiles, type DeleteDeps } from "../works/works.js";
import {
  HOME_SLIDES_MAX,
  SLIDE_ILLUSTRATIONS,
  SLIDE_TINTS,
  type CreateSlideInput,
  type SlideIllustration,
  type SlideTint,
  type UpdateSlideInput,
} from "./schemas.js";

/**
 * Portada editable (panel «Portada», solo Administrador): las diapositivas
 * del carrusel (textos, botones, color, foto o animalito) y el mapa del
 * taller. La tienda las lee en GET /home-content. Cada cambio queda en
 * audit_log. Las fotos se guardan en la carpeta "home" del almacenamiento.
 */

type Tx = Prisma.TransactionClient;

export const HOME_MESSAGES = {
  notFound: "Esa diapositiva ya no existe.",
  limit: `La portada admite hasta ${String(HOME_SLIDES_MAX)} diapositivas. Elimina una antes de crear otra.`,
} as const;

export interface SlideDto {
  id: string;
  sortOrder: number;
  active: boolean;
  eyebrow: string;
  title: string;
  highlight: string;
  body: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string | null;
  secondaryHref: string | null;
  bubble: string | null;
  tint: SlideTint;
  illustration: SlideIllustration | null;
  image: { url: string; alt: string; width: number | null; height: number | null } | null;
  updatedAt: string;
}

const isTint = (v: string): v is SlideTint => (SLIDE_TINTS as readonly string[]).includes(v);
const isIllustration = (v: string | null): v is SlideIllustration =>
  v !== null && (SLIDE_ILLUSTRATIONS as readonly string[]).includes(v);

export function toSlideDto(slide: HomeSlide): SlideDto {
  return {
    id: slide.id,
    sortOrder: slide.sortOrder,
    active: slide.active,
    eyebrow: slide.eyebrow,
    title: slide.title,
    highlight: slide.highlight,
    body: slide.body,
    primaryLabel: slide.primaryLabel,
    primaryHref: slide.primaryHref,
    secondaryLabel: slide.secondaryLabel,
    secondaryHref: slide.secondaryHref,
    bubble: slide.bubble,
    tint: isTint(slide.tint) ? slide.tint : "amarillo",
    illustration: isIllustration(slide.illustration) ? slide.illustration : null,
    image: slide.imageUrl
      ? {
          url: slide.imageUrl,
          alt: slide.imageAlt ?? "",
          width: slide.imageWidth,
          height: slide.imageHeight,
        }
      : null,
    updatedAt: slide.updatedAt.toISOString(),
  };
}

const slideOrder = [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }];

type Reader = Pick<PrismaClient, "homeSlide" | "setting"> | Tx;

async function showWorkshopMap(db: Reader): Promise<boolean> {
  const s = await db.setting.findUnique({ where: { id: 1 }, select: { showWorkshopMap: true } });
  return s?.showWorkshopMap ?? true;
}

/** Lo que muestra la tienda: diapositivas activas en orden y si va el mapa. */
export async function getHomeContent(
  db: Reader,
): Promise<{ slides: SlideDto[]; showWorkshopMap: boolean }> {
  const [slides, map] = await Promise.all([
    db.homeSlide.findMany({ where: { active: true }, orderBy: slideOrder, take: HOME_SLIDES_MAX }),
    showWorkshopMap(db),
  ]);
  return { slides: slides.map(toSlideDto), showWorkshopMap: map };
}

/** Panel: todas las diapositivas (también las ocultas) y el estado del mapa. */
export async function getAdminHome(
  db: Reader,
): Promise<{ items: SlideDto[]; showWorkshopMap: boolean }> {
  const [slides, map] = await Promise.all([
    db.homeSlide.findMany({ orderBy: slideOrder }),
    showWorkshopMap(db),
  ]);
  return { items: slides.map(toSlideDto), showWorkshopMap: map };
}

async function lockSlide(tx: Tx, id: string): Promise<HomeSlide> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "home_slides" WHERE "id" = ${id}::uuid FOR UPDATE`;
  const slide = rows.length ? await tx.homeSlide.findUnique({ where: { id } }) : null;
  if (!slide) throw errors.notFound(HOME_MESSAGES.notFound);
  return slide;
}

const AUDITED = [
  "eyebrow",
  "title",
  "highlight",
  "body",
  "primaryLabel",
  "primaryHref",
  "secondaryLabel",
  "secondaryHref",
  "bubble",
  "tint",
  "illustration",
  "sortOrder",
  "active",
] as const;

export async function createSlide(
  prisma: Pick<PrismaClient, "$transaction">,
  input: CreateSlideInput,
  actor: Actor,
  requestId?: string,
): Promise<SlideDto> {
  return prisma.$transaction(async (tx) => {
    // Un solo alta a la vez: el tope de diapositivas no se pasa por carreras.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('totalkids:home_slides'))`;
    const count = await tx.homeSlide.count();
    if (count >= HOME_SLIDES_MAX) {
      const issues = new Issues();
      issues.add("form", HOME_MESSAGES.limit);
      issues.throwIfAny();
    }
    const last = await tx.homeSlide.aggregate({ _max: { sortOrder: true } });
    const slide = await tx.homeSlide.create({
      data: {
        ...input,
        sortOrder: input.sortOrder ?? Math.min(99, (last._max.sortOrder ?? 0) + 1),
      },
    });
    await writeAudit(
      tx,
      actor,
      {
        action: "home_slide.created",
        resourceType: "home_slide",
        resourceId: slide.id,
        details: { title: `${slide.title} ${slide.highlight}` },
      },
      requestId,
    );
    return toSlideDto(slide);
  });
}

export async function updateSlide(
  prisma: Pick<PrismaClient, "$transaction">,
  id: string,
  input: UpdateSlideInput,
  actor: Actor,
  requestId?: string,
): Promise<SlideDto> {
  return prisma.$transaction(async (tx) => {
    const before = await lockSlide(tx, id);
    // El botón secundario va completo: texto y destino juntos (con lo ya guardado).
    const label = input.secondaryLabel === undefined ? before.secondaryLabel : input.secondaryLabel;
    const target = input.secondaryHref === undefined ? before.secondaryHref : input.secondaryHref;
    const issues = new Issues();
    if (label !== null && target === null) {
      issues.add("secondaryHref", "Escribe el destino del botón secundario o borra su texto.");
    }
    if (label === null && target !== null) {
      issues.add("secondaryLabel", "Escribe el texto del botón secundario o borra su destino.");
    }
    issues.throwIfAny();

    const slide = await tx.homeSlide.update({ where: { id }, data: input });
    const changes: Record<string, { before: unknown; after: unknown }> = {};
    for (const key of AUDITED) {
      if (input[key] !== undefined && input[key] !== before[key]) {
        changes[key] = { before: before[key], after: slide[key] };
      }
    }
    if (Object.keys(changes).length > 0) {
      const onlyActive = Object.keys(changes).length === 1 && "active" in changes;
      await writeAudit(
        tx,
        actor,
        {
          action: onlyActive
            ? slide.active
              ? "home_slide.activated"
              : "home_slide.deactivated"
            : "home_slide.updated",
          resourceType: "home_slide",
          resourceId: id,
          details: { title: `${slide.title} ${slide.highlight}`, changes } as Prisma.InputJsonValue,
        },
        requestId,
      );
    }
    return toSlideDto(slide);
  });
}

export async function deleteSlide(
  { prisma, storage, logger }: DeleteDeps,
  id: string,
  actor: Actor,
  requestId?: string,
): Promise<void> {
  const url = await prisma.$transaction(async (tx) => {
    const slide = await lockSlide(tx, id);
    await tx.homeSlide.delete({ where: { id } });
    await writeAudit(
      tx,
      actor,
      {
        action: "home_slide.deleted",
        resourceType: "home_slide",
        resourceId: id,
        details: { title: `${slide.title} ${slide.highlight}` },
      },
      requestId,
    );
    return slide.imageUrl;
  });
  if (url) await removeFiles(storage, logger, [url]);
}

/** Pone (o reemplaza) la foto de la diapositiva; la anterior se borra del almacenamiento. */
export async function setSlideImage(
  { prisma, storage, logger }: DeleteDeps,
  id: string,
  file: UploadedImage,
  alt: string,
  actor: Actor,
  requestId?: string,
): Promise<SlideDto> {
  const stored = await storage.save(file, "home");
  try {
    const { slide, previous } = await prisma.$transaction(async (tx) => {
      const before = await lockSlide(tx, id);
      const slide = await tx.homeSlide.update({
        where: { id },
        data: {
          imageUrl: stored.url,
          imageAlt: alt,
          imageWidth: file.detected.width,
          imageHeight: file.detected.height,
        },
      });
      await writeAudit(
        tx,
        actor,
        {
          action: "home_slide.image_saved",
          resourceType: "home_slide",
          resourceId: id,
          details: { title: `${slide.title} ${slide.highlight}` },
        },
        requestId,
      );
      return { slide, previous: before.imageUrl };
    });
    if (previous) await removeFiles(storage, logger, [previous]);
    return toSlideDto(slide);
  } catch (err) {
    await removeFiles(storage, logger, [stored.url]);
    throw err;
  }
}

/** Quita la foto: la diapositiva vuelve a mostrar su animalito. */
export async function removeSlideImage(
  { prisma, storage, logger }: DeleteDeps,
  id: string,
  actor: Actor,
  requestId?: string,
): Promise<SlideDto> {
  const { slide, previous } = await prisma.$transaction(async (tx) => {
    const before = await lockSlide(tx, id);
    const slide = await tx.homeSlide.update({
      where: { id },
      data: { imageUrl: null, imageAlt: null, imageWidth: null, imageHeight: null },
    });
    if (before.imageUrl) {
      await writeAudit(
        tx,
        actor,
        {
          action: "home_slide.image_removed",
          resourceType: "home_slide",
          resourceId: id,
          details: { title: `${slide.title} ${slide.highlight}` },
        },
        requestId,
      );
    }
    return { slide, previous: before.imageUrl };
  });
  if (previous) await removeFiles(storage, logger, [previous]);
  return toSlideDto(slide);
}

/** Muestra u oculta el mapa del taller en la portada. */
export async function setShowWorkshopMap(
  prisma: Pick<PrismaClient, "$transaction">,
  show: boolean,
  actor: Actor,
  requestId?: string,
): Promise<{ showWorkshopMap: boolean }> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('totalkids:settings'))`;
    const before = await showWorkshopMap(tx);
    await tx.setting.upsert({
      where: { id: 1 },
      create: { id: 1, pickupDetails: "", pickupEnabled: false, showWorkshopMap: show },
      update: { showWorkshopMap: show },
    });
    if (before !== show) {
      await writeAudit(
        tx,
        actor,
        {
          action: show ? "settings.workshop_map_shown" : "settings.workshop_map_hidden",
          resourceType: "settings",
          resourceId: "1",
          details: { changes: { showWorkshopMap: { before, after: show } } },
        },
        requestId,
      );
    }
    return { showWorkshopMap: show };
  });
}
