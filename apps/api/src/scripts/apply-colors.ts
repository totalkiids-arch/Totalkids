import { parseArgs } from "node:util";

import { loadEnv } from "../config/env.js";
import { createPrismaClient } from "../lib/prisma.js";
import {
  COLOR_OPTION_NAME,
  COLOR_PRODUCTS,
  findTarget,
  newSkus,
  planColorVariants,
  type ColorAction,
} from "../services/color-variants.js";

/**
 * Deja los muebles de melamina de COLOR_PRODUCTS con opción "Color": la variante
 * existente pasa a Blanco (mismo id, SKU, precio y stock) y se crean Azul, Verde
 * y Amarillo con su precio y stock 0 (a pedido). Volver a correrlo no duplica
 * nada. Con --dry-run solo muestra la tabla, sin escribir.
 *
 *   pnpm --filter @totalkids/api colors:apply --dry-run
 *   pnpm --filter @totalkids/api colors:apply
 */

const { values } = parseArgs({ options: { "dry-run": { type: "boolean", default: false } } });
const dryRun = values["dry-run"];

const env = loadEnv();
const prisma = createPrismaClient(env.DATABASE_URL);

interface Row {
  producto: string;
  acción: ColorAction;
  motivo: string;
  "SKU nuevos": string;
}

try {
  const products = await prisma.product.findMany({ select: { id: true, name: true, slug: true } });
  const rows: Row[] = [];

  for (const target of COLOR_PRODUCTS) {
    const found = findTarget(target, products);
    if (!found) {
      rows.push({
        producto: target.name,
        acción: "saltado",
        motivo: "no se encontró",
        "SKU nuevos": "",
      });
      continue;
    }
    const product = await prisma.product.findUniqueOrThrow({
      where: { id: found.id },
      select: {
        name: true,
        optionName: true,
        variants: {
          select: {
            id: true,
            sku: true,
            optionLabel: true,
            color: true,
            price: true,
            compareAtPrice: true,
            sortOrder: true,
          },
          orderBy: { sortOrder: "asc" },
        },
      },
    });
    const candidates = product.variants.flatMap((v) =>
      ["AZUL", "VERDE", "AMARILLO"].map((suffix) => `${v.sku}-${suffix}`),
    );
    const taken = await prisma.productVariant.findMany({
      where: { sku: { in: candidates }, productId: { not: found.id } },
      select: { sku: true },
    });
    const plan = planColorVariants(product, new Set(taken.map((t) => t.sku)));

    if (!dryRun && (plan.action === "creado" || plan.action === "actualizado")) {
      await prisma.$transaction(async (tx) => {
        if (plan.setOptionName) {
          await tx.product.update({
            where: { id: found.id },
            data: { optionName: COLOR_OPTION_NAME },
          });
        }
        for (const u of plan.updates) {
          await tx.productVariant.update({
            where: { id: u.id },
            data: { optionLabel: u.optionLabel, color: u.color },
          });
        }
        if (plan.creates.length > 0) {
          await tx.productVariant.createMany({
            data: plan.creates.map((c) => ({ ...c, productId: found.id })),
          });
        }
      });
    }
    rows.push({
      producto: product.name,
      acción: plan.action,
      motivo: plan.reason,
      "SKU nuevos": newSkus(plan).join(", "),
    });
  }

  console.log(dryRun ? "Simulación (--dry-run): no se escribió nada." : "Colores aplicados.");
  console.table(rows);
} finally {
  await prisma.$disconnect();
}
