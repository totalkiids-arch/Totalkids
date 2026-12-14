import type { HomeSlide, Prisma } from "../../generated/prisma/client.js";
import { errors } from "../../lib/errors.js";
import type { PrismaClient } from "../../lib/prisma.js";
import { Issues } from "../admin-catalog/common.js";
import { writeAudit, type Actor } from "../audit.js";
import { summaryInclude, toSummary, visibleProduct } from "../catalog.js";
import type { UploadedImage } from "../images/upload.js";
import { removeFiles, type DeleteDeps } from "../works/works.js";
import { listPublicClients, type ClientLogoDto } from "./clients.js";
import {
  HOME_SLIDES_MAX,
  PRODUCT_SLIDES_MAX,
  SLIDE_ILLUSTRATIONS,
  SLOGAN_TEXTS,
  SLIDE_TINTS,
  type CreateSlideInput,
  type SlideIllustration,
  type SloganText,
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
  productLimit: `La portada admite hasta ${String(PRODUCT_SLIDES_MAX)} diapositivas de producto visibles. Oculta una antes de mostrar otra.`,
  productMissing: "Ese producto no existe.",
} as const;

/** Producto vinculado a una diapositiva: lo que la tienda muestra de él. */
export interface SlideProductDto {
  id: string;
  slug: string;
  name: string;
  summary: string | null;
  price: number | null;
  compareAtPrice: number | null;
  priceVaries: boolean;
  onSale: boolean;
  image: { url: string; alt: string; width: number | null; height: number | null } | null;
  /** Solo en el panel: el producto se ve en la tienda. */
  visible?: boolean;
}

export interface SlideDto {
  id: string;
  sortOrder: number;
  active: boolean;
  eyebrow: string;
  title: string | null;
  highlight: string | null;
  body: string | null;
  primaryLabel: string | null;
  primaryHref: string | null;
  secondaryLabel: string | null;
  secondaryHref: string | null;
  bubble: string | null;
  tint: SlideTint;
  illustration: SlideIllustration | null;
  image: { url: string; alt: string; width: number | null; height: number | null } | null;
  /** Producto vinculado; null = diapositiva de eslogan. */
  product: SlideProductDto | null;
  updatedAt: string;
}

const isTint = (v: string): v is SlideTint => (SLIDE_TINTS as readonly string[]).includes(v);
const isIllustration = (v: string | null): v is SlideIllustration =>
  v !== null && (SLIDE_ILLUSTRATIONS as readonly string[]).includes(v);

export function toSlideDto(slide: HomeSlide, product: SlideProductDto | null = null): SlideDto {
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
    product,
    updatedAt: slide.updatedAt.toISOString(),
  };
}

const slideOrder = [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }];

const withProduct = { product: { include: summaryInclude } } satisfies Prisma.HomeSlideInclude;
type SlideWithProduct = Prisma.HomeSlideGetPayload<{ include: typeof withProduct }>;

type Db = Pick<PrismaClient, "homeSlide" | "setting" | "product" | "clientLogo"> | Tx;

/**
 * Diapositivas → respuesta, con los datos de su producto. En la tienda
 * (`admin` = false) se omiten las de productos que no se ven; el panel las
 * recibe con `product.visible`.
 */
async function toDtos(db: Db, slides: SlideWithProduct[], admin: boolean): Promise<SlideDto[]> {
  const ids = slides.flatMap((s) => (s.productId ? [s.productId] : []));
  const visible = new Set(
    ids.length === 0
      ? []
      : (
          await db.product.findMany({
            where: { id: { in: ids }, ...visibleProduct() },
            select: { id: true },
          })
        ).map((p) => p.id),
  );
  const dtos: SlideDto[] = [];
  for (const slide of slides) {
    if (!slide.product) {
      dtos.push(toSlideDto(slide));
      continue;
    }
    const shown = visible.has(slide.product.id);
    if (!admin && !shown) continue;
    const summary = toSummary(slide.product);
    dtos.push(
      toSlideDto(slide, {
        id: slide.product.id,
        slug: summary.slug,
        name: summary.name,
        summary: summary.summary,
        price: summary.price,
        compareAtPrice: summary.compareAtPrice,
        priceVaries: summary.priceVaries,
        onSale: summary.onSale,
        image: summary.image,
        ...(admin ? { visible: shown } : {}),
      }),
    );
  }
  return dtos;
}

/** Título para la auditoría: el propio o el nombre del producto. */
const auditTitle = (slide: SlideWithProduct) =>
  `${slide.title ?? slide.product?.name ?? ""} ${slide.highlight ?? ""}`.trim();

/** Relee la diapositiva con su producto para responder al panel. */
async function dtoOf(tx: Tx, id: string): Promise<SlideDto> {
  const slide = await tx.homeSlide.findUnique({ where: { id }, include: withProduct });
  const [dto] = slide ? await toDtos(tx, [slide], true) : [];
  if (!dto) throw errors.notFound(HOME_MESSAGES.notFound);
  return dto;
}

/**
 * Producto existente y tope de diapositivas de producto visibles. Toma el
 * mismo bloqueo que el alta para que dos peticiones a la vez no pasen el tope.
 */
async function checkProduct(
  tx: Tx,
  productId: string | null,
  active: boolean,
  exceptId: string | null,
): Promise<void> {
  if (productId === null) return;
  const issues = new Issues();
  if ((await tx.product.count({ where: { id: productId } })) === 0) {
    issues.add("productId", HOME_MESSAGES.productMissing);
    issues.throwIfAny();
  }
  if (!active) return;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('totalkids:home_slides'))`;
  const shown = await tx.homeSlide.count({
    where: {
      active: true,
      productId: { not: null },
      ...(exceptId ? { id: { not: exceptId } } : {}),
    },
  });
  if (shown >= PRODUCT_SLIDES_MAX) {
    issues.add("form", HOME_MESSAGES.productLimit);
    issues.throwIfAny();
  }
}

async function showWorkshopMap(db: Db): Promise<boolean> {
  const s = await db.setting.findUnique({ where: { id: 1 }, select: { showWorkshopMap: true } });
  return s?.showWorkshopMap ?? true;
}

/** Lo que muestra la tienda: diapositivas activas en orden, si va el mapa y los logos de clientes. */
export async function getHomeContent(
  db: Db,
): Promise<{ slides: SlideDto[]; showWorkshopMap: boolean; clients: ClientLogoDto[] }> {
  const [slides, map, clients] = await Promise.all([
    db.homeSlide.findMany({
      where: { active: true },
      orderBy: slideOrder,
      take: HOME_SLIDES_MAX,
      include: withProduct,
    }),
    showWorkshopMap(db),
    listPublicClients(db),
  ]);
  return { slides: await toDtos(db, slides, false), showWorkshopMap: map, clients };
}

/** Panel: todas las diapositivas (también las ocultas) y el estado del mapa. */
export async function getAdminHome(
  db: Db,
): Promise<{ items: SlideDto[]; showWorkshopMap: boolean }> {
  const [slides, map] = await Promise.all([
    db.homeSlide.findMany({ orderBy: slideOrder, include: withProduct }),
    showWorkshopMap(db),
  ]);
  return { items: await toDtos(db, slides, true), showWorkshopMap: map };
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
  "productId",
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
    await checkProduct(tx, input.productId, input.active, null);
    const last = await tx.homeSlide.aggregate({ _max: { sortOrder: true } });
    const slide = await tx.homeSlide.create({
      data: {
        ...input,
        sortOrder: input.sortOrder ?? Math.min(99, (last._max.sortOrder ?? 0) + 1),
      },
      include: withProduct,
    });
    await writeAudit(
      tx,
      actor,
      {
        action: "home_slide.created",
        resourceType: "home_slide",
        resourceId: slide.id,
        details: { title: auditTitle(slide) },
      },
      requestId,
    );
    return dtoOf(tx, slide.id);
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

    // Sin producto, la diapositiva de eslogan necesita todos sus textos (estado final).
    const productId = input.productId === undefined ? before.productId : input.productId;
    if (productId === null) {
      for (const key of Object.keys(SLOGAN_TEXTS) as SloganText[]) {
        const value = input[key] === undefined ? before[key] : input[key];
        if (value === null) issues.add(key, SLOGAN_TEXTS[key]);
      }
      issues.throwIfAny();
    }
    // El tope se revisa solo si pasa a ser (o cambia) una de producto visible.
    const active = input.active ?? before.active;
    const wasShownProduct = before.productId !== null && before.active;
    if (!wasShownProduct || productId !== before.productId) {
      await checkProduct(tx, productId, active, id);
    }

    const slide = await tx.homeSlide.update({ where: { id }, data: input, include: withProduct });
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
          details: { title: auditTitle(slide), changes } as Prisma.InputJsonValue,
        },
        requestId,
      );
    }
    return dtoOf(tx, id);
  });
}

export async function deleteSlide(
  { prisma, storage, logger }: DeleteDeps,
  id: string,
  actor: Actor,
  requestId?: string,
): Promise<void> {
  const url = await prisma.$transaction(async (tx) => {
    await lockSlide(tx, id);
    const slide = await tx.homeSlide.findUniqueOrThrow({ where: { id }, include: withProduct });
    await tx.homeSlide.delete({ where: { id } });
    await writeAudit(
      tx,
      actor,
      {
        action: "home_slide.deleted",
        resourceType: "home_slide",
        resourceId: id,
        details: { title: auditTitle(slide) },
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
    const { dto, previous } = await prisma.$transaction(async (tx) => {
      const before = await lockSlide(tx, id);
      const slide = await tx.homeSlide.update({
        where: { id },
        data: {
          imageUrl: stored.url,
          imageAlt: alt,
          imageWidth: file.detected.width,
          imageHeight: file.detected.height,
        },
        include: withProduct,
      });
      await writeAudit(
        tx,
        actor,
        {
          action: "home_slide.image_saved",
          resourceType: "home_slide",
          resourceId: id,
          details: { title: auditTitle(slide) },
        },
        requestId,
      );
      return { dto: await dtoOf(tx, id), previous: before.imageUrl };
    });
    if (previous) await removeFiles(storage, logger, [previous]);
    return dto;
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
  const { dto, previous } = await prisma.$transaction(async (tx) => {
    const before = await lockSlide(tx, id);
    const slide = await tx.homeSlide.update({
      where: { id },
      data: { imageUrl: null, imageAlt: null, imageWidth: null, imageHeight: null },
      include: withProduct,
    });
    if (before.imageUrl) {
      await writeAudit(
        tx,
        actor,
        {
          action: "home_slide.image_removed",
          resourceType: "home_slide",
          resourceId: id,
          details: { title: auditTitle(slide) },
        },
        requestId,
      );
    }
    return { dto: await dtoOf(tx, id), previous: before.imageUrl };
  });
  if (previous) await removeFiles(storage, logger, [previous]);
  return dto;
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
