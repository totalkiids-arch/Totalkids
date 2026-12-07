import { randomBytes } from "node:crypto";

import type { ExternalSource } from "../../generated/prisma/enums.js";
import { errors } from "../../lib/errors.js";
import type { PrismaClient } from "../../lib/prisma.js";
import { createProduct } from "../admin-catalog/products.js";
import { PRODUCT_NAME_MAX } from "../admin-catalog/schemas.js";
import { writeAudit, type Actor } from "../audit.js";
import {
  detailList,
  EXTERNAL_MESSAGES,
  externalProductDto,
  type ExternalProductDto,
} from "./admin.js";
import { DRAFT_DESCRIPTION, draftLeadTime, draftOptions } from "./draft-content.js";
import { SOURCE_INFO } from "./sources.js";

/**
 * «Pasar a mi catálogo»: crea un producto en BORRADOR (en Línea JUNJI o, si
 * viene de un sitio de hogar, en Montessori y Pikler) a partir de un mueble
 * externo. Lleva el nombre, las medidas, el precio sugerido, el plazo de
 * fabricación y una variante por color (o tamaño) del sitio; NO las fotos ni
 * el texto del otro sitio (son de esa empresa): el editor los muestra como
 * «Referencia» y la publicación exige una descripción propia.
 *
 * Usa el mismo `createProduct` del panel (mismas reglas y auditoría). Antes,
 * el mueble se marca «pasado a la tienda» de forma condicional: dos clics a la
 * vez no crean dos productos.
 */

export const JUNJI_CATEGORY_SLUG = "junji";

export { DRAFT_DESCRIPTION } from "./draft-content.js";

export const DRAFT_MESSAGES = {
  noCategory: "Activa la categoría «Línea JUNJI» en Categorías para pasar muebles a tu catálogo.",
  noHomeCategory:
    "Activa la categoría «Montessori y Pikler» en Categorías para pasar muebles a tu catálogo.",
} as const;

/** Categoría del borrador: los sitios institucionales van a Línea JUNJI; los de hogar, a Montessori y Pikler. */
export const HOME_CATEGORY_SLUG = "montessori-pikler";
const HOME_SOURCES: readonly ExternalSource[] = ["monchy", "crella", "moos", "kids_space"];

const SKU_PREFIX: Record<ExternalSource, string> = {
  montessori_kids: "MK",
  clic_innova: "CI",
  mobiland: "MB",
  bracace: "BR",
  monchy: "MO",
  crella: "CR",
  moos: "MD",
  kids_space: "KS",
};

/** SKU provisional y único: el Administrador lo cambia por el suyo en Productos. */
function draftSku(source: ExternalSource): string {
  return `EXT-${SKU_PREFIX[source]}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export interface DraftResult {
  /** Producto creado en la tienda, en borrador. */
  productId: string;
  externalProduct: ExternalProductDto;
}

export async function createDraftFromExternal(
  prisma: Pick<PrismaClient, "$transaction" | "externalProduct" | "category">,
  id: string,
  actor: Actor,
  requestId?: string,
): Promise<DraftResult> {
  const external = await prisma.externalProduct.findUnique({ where: { id } });
  if (!external) throw errors.notFound(EXTERNAL_MESSAGES.notFound);
  if (external.status === "imported") {
    throw errors.conflict(EXTERNAL_MESSAGES.imported, { field: "form" });
  }
  const home = HOME_SOURCES.includes(external.source);
  const category = await prisma.category.findUnique({
    where: { slug: home ? HOME_CATEGORY_SLUG : JUNJI_CATEGORY_SLUG },
  });
  if (!category?.active) {
    throw errors.conflict(home ? DRAFT_MESSAGES.noHomeCategory : DRAFT_MESSAGES.noCategory, {
      field: "form",
    });
  }

  // Se reserva el mueble: si otro clic llegó antes, este no crea nada.
  const claimed = await prisma.externalProduct.updateMany({
    where: { id, status: external.status },
    data: { status: "imported" },
  });
  if (claimed.count === 0) throw errors.conflict(EXTERNAL_MESSAGES.imported, { field: "form" });

  // Colores o tamaños del sitio: una variante por opción, todas con el precio de referencia.
  const options = draftOptions(detailList(external.details));
  const variants =
    options.values.length > 0
      ? options.values.map((o) => ({ optionLabel: o.label, color: o.color, size: o.size }))
      : [{ optionLabel: null, color: null, size: null }];

  let productId: string;
  try {
    const product = await createProduct(
      prisma,
      {
        name: external.name.slice(0, PRODUCT_NAME_MAX),
        summary: null,
        description: DRAFT_DESCRIPTION,
        dimensions: external.dimensions,
        optionName: options.optionName,
        leadTime: draftLeadTime(external.description),
        categoryId: category.id,
        status: "draft",
        variants: variants.map((v) => ({
          sku: draftSku(external.source),
          ...v,
          price: external.price,
          compareAtPrice: null,
          stockPhysical: 0,
        })),
      },
      actor,
      requestId,
    );
    productId = product.id;
  } catch (error) {
    // Sin producto, el mueble vuelve a su estado anterior.
    await prisma.externalProduct.updateMany({
      where: { id, status: "imported", importedProductId: null },
      data: { status: external.status },
    });
    throw error;
  }

  const saved = await prisma.$transaction(async (tx) => {
    const row = await tx.externalProduct.update({
      where: { id },
      data: { importedProductId: productId },
    });
    await writeAudit(
      tx,
      actor,
      {
        action: "external_product.imported",
        resourceType: "external_product",
        resourceId: id,
        details: {
          summary: `${external.name} (${SOURCE_INFO[external.source].label}) pasó a tu catálogo como borrador`,
          productId,
        },
      },
      requestId,
    );
    return row;
  });
  return { productId, externalProduct: externalProductDto(saved) };
}
