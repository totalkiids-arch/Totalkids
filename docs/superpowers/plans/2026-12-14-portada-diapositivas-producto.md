# Portada: diapositivas de producto — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que una diapositiva del carrusel de la portada pueda vincularse a un producto del catálogo y tome de él nombre, resumen, precio y foto, con un máximo de 3 diapositivas de producto visibles.

**Architecture:** Columna opcional `product_id` en `home_slides`; los textos de la diapositiva pasan a ser opcionales cuando hay producto (`CHECK` en la base). La API adjunta un resumen del producto (reutiliza `toSummary` del catálogo) y oculta en `/home-content` las de productos no visibles. La web resuelve en `heroSlideFrom` los valores efectivos; el panel agrega un alta «de producto» con buscador por URL (`?buscar=`).

**Tech Stack:** Express + Prisma 7 + PostgreSQL 18 + zod (API, vitest + supertest), Next.js App Router + server actions + zod (web, vitest).

**Spec:** `docs/superpowers/specs/2026-12-14-portada-diapositivas-producto-design.md`

## Global Constraints

- Máximo de diapositivas de producto visibles: `3` (`PRODUCT_SLIDES_MAX`).
- Total de diapositivas: `HOME_SLIDES_MAX = 10` (sin cambios).
- Mensaje del límite: «La portada admite hasta 3 diapositivas de producto visibles. Oculta una antes de mostrar otra.»
- Producto inexistente: «Ese producto no existe.» en el campo `productId`.
- Valores por defecto en diapositiva de producto: etiqueta «Nuevo» (la propone el formulario), botón «Ver producto», destino `/producto/<slug>`.
- Precio: «Desde $X» si `priceVaries`, «$X» si no, «Consultar precio» si `null`; precio anterior tachado si `compareAtPrice` no es null.
- Todo el texto visible y los comentarios en español, como el resto del repo.
- Comandos: tests de la API con `pnpm --filter @totalkids/api test`, de la web con `pnpm --filter @totalkids/web test`; base de test con `pnpm db:migrate:test` desde la raíz.

**Ajuste al spec:** el producto de una diapositiva ya creada no se cambia desde el panel (para otro producto se crea otra diapositiva). El buscador está solo en el alta. Se actualiza el spec en la Tarea 6.

---

### Task 1: Base de datos — `product_id` y textos opcionales

**Files:**

- Create: `apps/api/prisma/migrations/20261214120000_portada_diapositivas_producto/migration.sql`
- Modify: `apps/api/prisma/schema.prisma` (modelos `HomeSlide` y `Product`)

**Interfaces:**

- Produces: `HomeSlide.productId: string | null`, `HomeSlide.title|highlight|body|primaryLabel|primaryHref: string | null`, relación `HomeSlide.product`, `Product.homeSlides`.

- [ ] **Step 1: Escribir la migración**

```sql
-- Diapositivas de producto en la portada: una diapositiva puede vincularse a un
-- producto del catálogo; entonces sus textos son opcionales (se usan los del producto).

ALTER TABLE "home_slides"
  ADD COLUMN "product_id" UUID,
  ALTER COLUMN "title" DROP NOT NULL,
  ALTER COLUMN "highlight" DROP NOT NULL,
  ALTER COLUMN "body" DROP NOT NULL,
  ALTER COLUMN "primary_label" DROP NOT NULL,
  ALTER COLUMN "primary_href" DROP NOT NULL;

-- Los productos no se borran desde la API (se desactivan): RESTRICT solo frena un borrado manual.
ALTER TABLE "home_slides" ADD CONSTRAINT "home_slides_product_id_fkey"
  FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "home_slides_product_id_idx" ON "home_slides"("product_id");

-- Una diapositiva de eslogan (sin producto) sigue necesitando todos sus textos.
ALTER TABLE "home_slides" ADD CONSTRAINT "home_slides_texts_or_product" CHECK (
  "product_id" IS NOT NULL OR (
    "title" IS NOT NULL AND "highlight" IS NOT NULL AND "body" IS NOT NULL
    AND "primary_label" IS NOT NULL AND "primary_href" IS NOT NULL
  )
);
```

- [ ] **Step 2: Actualizar `schema.prisma`**

En `model HomeSlide`, reemplazar las líneas de `title`, `highlight`, `body`, `primaryLabel` y `primaryHref` y agregar el producto:

```prisma
  /// Producto vinculado: la diapositiva muestra su nombre, resumen, precio y foto.
  /// Con producto, los textos vacíos (null) usan los del producto.
  productId      String?  @map("product_id") @db.Uuid
  title          String?  @db.VarChar(60)
  /// Palabras destacadas en la tarjeta blanca inclinada («aprender jugando»). Con producto va el precio.
  highlight      String?  @db.VarChar(40)
  body           String?  @db.VarChar(300)
  primaryLabel   String?  @map("primary_label") @db.VarChar(40)
  /// Ruta interna de la tienda ("/catalogo/mesas"). Con producto se ignora: va a su ficha.
  primaryHref    String?  @map("primary_href") @db.VarChar(200)
```

y antes de `@@index([active, sortOrder])`:

```prisma
  product        Product? @relation(fields: [productId], references: [id], onDelete: Restrict)

  @@index([productId])
```

En `model Product`, después de `extras ProductExtra[]`:

```prisma
  /// Diapositivas de la portada que muestran este producto.
  homeSlides           HomeSlide[]
```

- [ ] **Step 3: Aplicar a la base de test y generar el cliente**

Run (desde la raíz): `pnpm db:migrate:test && pnpm --filter @totalkids/api exec prisma generate`
Expected: «All migrations have been successfully applied.» y «Generated Prisma Client».

- [ ] **Step 4: Confirmar que la API compila con errores esperados**

Run: `pnpm --filter @totalkids/api typecheck`
Expected: FALLA en `src/services/home/home.ts` (`SlideDto.title` es `string` y ahora llega `string | null`). Se arregla en la Tarea 2; no hacer commit todavía si el hook de commit corre typecheck. Si no lo corre:

```bash
git add apps/api/prisma
git commit -m "Portada: product_id y textos opcionales en home_slides"
```

---

### Task 2: API — vincular producto, límite de 3 y datos del producto

**Files:**

- Modify: `apps/api/src/services/catalog.ts` (exportar `summaryInclude`, `toSummary`, `SummaryRow`)
- Modify: `apps/api/src/services/home/schemas.ts`
- Modify: `apps/api/src/services/home/home.ts`
- Test: `apps/api/test/home.db.test.ts`

**Interfaces:**

- Consumes: columnas de la Tarea 1.
- Produces (respuesta JSON de `/home-content` y `/admin/home-slides`):

```ts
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
  /** Solo en /admin/home-slides: el producto se ve en la tienda. */
  visible?: boolean;
}
// SlideDto: title, highlight, body, primaryLabel, primaryHref pasan a `string | null`;
// se agrega `product: SlideProductDto | null`.
// Cuerpos: `productId?: string | null` en POST y PATCH.
```

- [ ] **Step 1: Escribir los tests que fallan**

En `apps/api/test/home.db.test.ts`, agregar dentro del `describe`, después de `scenario`:

```ts
async function product(db: PrismaClient, slug: string, status: "active" | "draft" = "active") {
  const category = await db.category.findFirstOrThrow({ where: { active: true } });
  const row = await db.product.create({
    data: {
      categoryId: category.id,
      name: `Mesa ${slug}`,
      slug,
      summary: `Resumen ${slug}`,
      status,
      publishedAt: status === "active" ? new Date("2026-01-01") : null,
    },
  });
  await db.productVariant.createMany({
    data: [
      { productId: row.id, sku: `${slug}-1`, price: 129_990 },
      { productId: row.id, sku: `${slug}-2`, price: 149_990 },
    ],
  });
  return row;
}

const PRODUCT_SLIDE = { eyebrow: "Nuevo" };
```

y estos casos:

```ts
it("diapositiva de producto: sin textos usa los del producto; la tienda la ve", async () => {
  await scenario(async ({ db, app, h }) => {
    const p = await product(db, "hs-mesa-1");
    const created = await request(app)
      .post(api("/admin/home-slides"))
      .set(h)
      .send({ ...PRODUCT_SLIDE, productId: p.id });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      title: null,
      highlight: null,
      body: null,
      primaryLabel: null,
      primaryHref: null,
      product: {
        id: p.id,
        slug: "hs-mesa-1",
        name: "Mesa hs-mesa-1",
        summary: "Resumen hs-mesa-1",
        price: 129_990,
        priceVaries: true,
        visible: true,
      },
    });

    const pub = await request(app).get(api("/home-content"));
    expect(pub.body.slides).toHaveLength(1);
    expect(pub.body.slides[0].product).toMatchObject({ slug: "hs-mesa-1", price: 129_990 });
    expect(pub.body.slides[0].product.visible).toBeUndefined();

    const missing = await request(app)
      .post(api("/admin/home-slides"))
      .set(h)
      .send({ ...PRODUCT_SLIDE, productId: "0195f3a0-0000-7000-8000-000000000099" });
    expect(missing.status).toBe(422);
    expect(issueAt(missing.body, "productId")).toBe("Ese producto no existe.");

    const slogan = await request(app)
      .post(api("/admin/home-slides"))
      .set(h)
      .send({ ...SLIDE, title: null });
    expect(slogan.status).toBe(422);
    expect(issueAt(slogan.body, "title")).toBe("Escribe el título.");
  });
});

it("máximo 3 de producto visibles; oculta se acepta y no se puede activar una 4.ª", async () => {
  await scenario(async ({ db, app, h }) => {
    for (const n of [1, 2, 3]) {
      const p = await product(db, `hs-lim-${String(n)}`);
      const ok = await request(app)
        .post(api("/admin/home-slides"))
        .set(h)
        .send({ ...PRODUCT_SLIDE, productId: p.id });
      expect(ok.status).toBe(201);
    }
    const fourth = await product(db, "hs-lim-4");
    const over = await request(app)
      .post(api("/admin/home-slides"))
      .set(h)
      .send({ ...PRODUCT_SLIDE, productId: fourth.id });
    expect(over.status).toBe(422);
    expect(issueAt(over.body, "form")).toContain("hasta 3 diapositivas de producto");

    const hidden = await request(app)
      .post(api("/admin/home-slides"))
      .set(h)
      .send({ ...PRODUCT_SLIDE, productId: fourth.id, active: false });
    expect(hidden.status).toBe(201);
    const activate = await request(app)
      .patch(api(`/admin/home-slides/${String(hidden.body.id)}`))
      .set(h)
      .send({ active: true });
    expect(activate.status).toBe(422);

    // Una de eslogan no cuenta para el límite.
    expect((await request(app).post(api("/admin/home-slides")).set(h).send(SLIDE)).status).toBe(
      201,
    );
  });
});

it("producto no visible: la tienda omite la diapositiva y el panel la marca", async () => {
  await scenario(async ({ db, app, h }) => {
    const draft = await product(db, "hs-borrador", "draft");
    const created = await request(app)
      .post(api("/admin/home-slides"))
      .set(h)
      .send({ ...PRODUCT_SLIDE, productId: draft.id, title: "Muy pronto" });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ title: "Muy pronto", product: { visible: false } });
    expect((await request(app).get(api("/home-content"))).body.slides).toHaveLength(0);

    const list = await request(app).get(api("/admin/home-slides")).set(h);
    expect(list.body.items[0].product.visible).toBe(false);

    // Quitar el producto exige los textos de eslogan.
    const unlink = await request(app)
      .patch(api(`/admin/home-slides/${String(created.body.id)}`))
      .set(h)
      .send({ productId: null });
    expect(unlink.status).toBe(422);
    expect(issueAt(unlink.body, "highlight")).toBe("Escribe el texto destacado.");
  });
});
```

Nota: `issueAt(body, "form")` — si `Issues.add("form", …)` produce el path `"form"` (así lo usa hoy `HOME_MESSAGES.limit`). Si no, cambiar el test al path que devuelva el caso de `HOME_MESSAGES.limit` existente.

- [ ] **Step 2: Correr los tests y ver que fallan**

Run: `pnpm --filter @totalkids/api exec vitest run test/home.db.test.ts`
Expected: FAIL (`productId` rechazado por `strictObject`, y error de compilación de la Tarea 1).

- [ ] **Step 3: Exportar el resumen del catálogo**

En `apps/api/src/services/catalog.ts` cambiar `const summaryInclude`, `type SummaryRow` y `function toSummary` a `export const summaryInclude`, `export type SummaryRow` y `export function toSummary`. Nada más cambia.

- [ ] **Step 4: Esquemas (`schemas.ts`)**

Agregar después de `SLIDE_ORDER_MAX`:

```ts
/** Diapositivas de producto visibles a la vez. */
export const PRODUCT_SLIDES_MAX = 3;

/** Textos que una diapositiva de eslogan necesita y una de producto puede dejar vacíos. */
export const SLOGAN_TEXTS = {
  title: "Escribe el título.",
  highlight: "Escribe el texto destacado.",
  body: "Escribe el texto de la diapositiva.",
  primaryLabel: "Escribe el texto del botón principal.",
  primaryHref: "Escribe el destino, por ejemplo /catalogo.",
} as const;
export type SloganText = keyof typeof SLOGAN_TEXTS;
```

En `slideFields` agregar:

```ts
  productId: z.uuid("Elige un producto de la lista.").nullable(),
```

Agregar la regla para el alta:

```ts
/** Sin producto, la diapositiva de eslogan lleva todos sus textos. */
function sloganTexts<T extends { productId: string | null } & Record<SloganText, string | null>>(
  value: T,
  ctx: z.RefinementCtx,
) {
  if (value.productId !== null) return;
  for (const key of Object.keys(SLOGAN_TEXTS) as SloganText[]) {
    if (value[key] === null)
      ctx.addIssue({ code: "custom", path: [key], message: SLOGAN_TEXTS[key] });
  }
}
```

Reemplazar `createSlideBody` por:

```ts
export const createSlideBody = z
  .strictObject({
    ...slideFields,
    productId: slideFields.productId.optional().default(null),
    title: slideFields.title.nullable().optional().default(null),
    highlight: slideFields.highlight.nullable().optional().default(null),
    body: slideFields.body.nullable().optional().default(null),
    primaryLabel: slideFields.primaryLabel.nullable().optional().default(null),
    primaryHref: slideFields.primaryHref.nullable().optional().default(null),
    secondaryLabel: slideFields.secondaryLabel.optional().default(null),
    secondaryHref: slideFields.secondaryHref.optional().default(null),
    bubble: slideFields.bubble.optional().default(null),
    tint: slideFields.tint.optional().default("amarillo"),
    illustration: slideFields.illustration.optional().default("jirafa"),
    sortOrder: slideFields.sortOrder.optional(),
    active: slideFields.active.optional().default(true),
  })
  .superRefine(secondaryPair)
  .superRefine(sloganTexts);
```

En `updateSlideBody`, cambiar las cinco líneas de textos y agregar `productId`:

```ts
    productId: slideFields.productId.optional(),
    title: slideFields.title.nullable().optional(),
    highlight: slideFields.highlight.nullable().optional(),
    body: slideFields.body.nullable().optional(),
    primaryLabel: slideFields.primaryLabel.nullable().optional(),
    primaryHref: slideFields.primaryHref.nullable().optional(),
```

- [ ] **Step 5: Servicio (`home.ts`)**

Imports nuevos:

```ts
import { summaryInclude, toSummary, visibleProduct } from "../catalog.js";
import { PRODUCT_SLIDES_MAX, SLOGAN_TEXTS, type SloganText } from "./schemas.js";
```

(Fusionar con el import existente de `./schemas.js`.)

Mensajes y tipos:

```ts
export const HOME_MESSAGES = {
  notFound: "Esa diapositiva ya no existe.",
  limit: `La portada admite hasta ${String(HOME_SLIDES_MAX)} diapositivas. Elimina una antes de crear otra.`,
  productLimit: `La portada admite hasta ${String(PRODUCT_SLIDES_MAX)} diapositivas de producto visibles. Oculta una antes de mostrar otra.`,
  productMissing: "Ese producto no existe.",
} as const;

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
```

En `SlideDto`: `title`, `highlight`, `body`, `primaryLabel`, `primaryHref` pasan a `string | null`; agregar `product: SlideProductDto | null;`.

`toSlideDto` recibe el producto:

```ts
export function toSlideDto(slide: HomeSlide, product: SlideProductDto | null = null): SlideDto {
  return {
    // …campos actuales sin cambios…
    product,
    updatedAt: slide.updatedAt.toISOString(),
  };
}
```

Carga de productos (una consulta para todas las diapositivas):

```ts
type SlideWithProduct = Prisma.HomeSlideGetPayload<{
  include: { product: { include: typeof summaryInclude } };
}>;
const withProduct = { product: { include: summaryInclude } } satisfies Prisma.HomeSlideInclude;

type Db = Pick<PrismaClient, "homeSlide" | "setting" | "product"> | Tx;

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
    const s = toSummary(slide.product);
    dtos.push(
      toSlideDto(slide, {
        id: slide.product.id,
        slug: s.slug,
        name: s.name,
        summary: s.summary,
        price: s.price,
        compareAtPrice: s.compareAtPrice,
        priceVaries: s.priceVaries,
        onSale: s.onSale,
        image: s.image,
        ...(admin ? { visible: shown } : {}),
      }),
    );
  }
  return dtos;
}

/** Título para la auditoría: el propio o el nombre del producto. */
const auditTitle = (slide: SlideWithProduct) =>
  `${slide.title ?? slide.product?.name ?? ""} ${slide.highlight ?? ""}`.trim();
```

Reemplazar `type Reader = …` por el `Db` de arriba (y usarlo en `showWorkshopMap`, `getHomeContent`, `getAdminHome`).

`getHomeContent` y `getAdminHome`:

```ts
export async function getHomeContent(
  db: Db,
): Promise<{ slides: SlideDto[]; showWorkshopMap: boolean }> {
  const [slides, map] = await Promise.all([
    db.homeSlide.findMany({
      where: { active: true },
      orderBy: slideOrder,
      take: HOME_SLIDES_MAX,
      include: withProduct,
    }),
    showWorkshopMap(db),
  ]);
  return { slides: await toDtos(db, slides, false), showWorkshopMap: map };
}

export async function getAdminHome(
  db: Db,
): Promise<{ items: SlideDto[]; showWorkshopMap: boolean }> {
  const [slides, map] = await Promise.all([
    db.homeSlide.findMany({ orderBy: slideOrder, include: withProduct }),
    showWorkshopMap(db),
  ]);
  return { items: await toDtos(db, slides, true), showWorkshopMap: map };
}
```

Validación compartida por alta y edición:

```ts
/**
 * Producto existente y tope de diapositivas de producto visibles. Toma el mismo
 * bloqueo que el alta para que dos peticiones a la vez no pasen el tope.
 */
async function checkProduct(
  tx: Tx,
  productId: string | null,
  active: boolean,
  exceptId: string | null,
): Promise<void> {
  if (productId === null) return;
  const issues = new Issues();
  const exists = await tx.product.count({ where: { id: productId } });
  if (exists === 0) issues.add("productId", HOME_MESSAGES.productMissing);
  issues.throwIfAny();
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

/** Relee la diapositiva con su producto para responder. */
async function dtoOf(tx: Tx, id: string): Promise<SlideDto> {
  const slide = await tx.homeSlide.findUniqueOrThrow({ where: { id }, include: withProduct });
  const [dto] = await toDtos(tx, [slide], true);
  if (!dto) throw errors.notFound(HOME_MESSAGES.notFound);
  return dto;
}
```

En `createSlide`, después del control de `HOME_SLIDES_MAX` y antes de `create`:

```ts
await checkProduct(tx, input.productId, input.active, null);
```

Cambiar `create` para incluir el producto, la auditoría y la respuesta:

```ts
const slide = await tx.homeSlide.create({
  data: { ...input, sortOrder: input.sortOrder ?? Math.min(99, (last._max.sortOrder ?? 0) + 1) },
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
```

En `updateSlide`, después de `issues.throwIfAny()` del botón secundario, validar el estado final:

```ts
const productId = input.productId === undefined ? before.productId : input.productId;
const active = input.active ?? before.active;
if (productId === null) {
  for (const key of Object.keys(SLOGAN_TEXTS) as SloganText[]) {
    const value = input[key] === undefined ? before[key] : input[key];
    if (value === null) issues.add(key, SLOGAN_TEXTS[key]);
  }
  issues.throwIfAny();
}
// Solo se revisa el tope si la diapositiva pasa a ser de producto visible.
const wasShownProduct = before.productId !== null && before.active;
if (!wasShownProduct || productId !== before.productId) {
  await checkProduct(tx, productId, active, id);
}
```

y cambiar el `update` y el final:

```ts
    const slide = await tx.homeSlide.update({ where: { id }, data: input, include: withProduct });
    // …bucle de AUDITED sin cambios…
          details: { title: auditTitle(slide), changes } as Prisma.InputJsonValue,
    // …
    return dtoOf(tx, id);
```

Agregar `"productId"` al final de `AUDITED`.

En `deleteSlide`, `setSlideImage` y `removeSlideImage`: los `update`/`lockSlide` que arman `details: { title: … }` pasan a usar `include: withProduct` en el `update` y `auditTitle(slide)`; `deleteSlide` usa `const slide = await tx.homeSlide.findUniqueOrThrow({ where: { id }, include: withProduct })` después de `lockSlide`. `setSlideImage` y `removeSlideImage` devuelven `dtoOf(tx, id)` dentro de la transacción (devolver `{ dto, previous }` en lugar de `{ slide, previous }`).

- [ ] **Step 6: Correr los tests**

Run: `pnpm --filter @totalkids/api exec vitest run test/home.db.test.ts && pnpm --filter @totalkids/api typecheck`
Expected: PASS (7 casos) y typecheck sin errores. Si `routes/home.ts` no compila por tipos, solo ajustar firmas: las rutas ya pasan `prisma` y devuelven lo que entrega el servicio.

- [ ] **Step 7: Commit**

```bash
git add apps/api/prisma apps/api/src/services/catalog.ts apps/api/src/services/home apps/api/test/home.db.test.ts
git commit -m "Portada: diapositivas vinculadas a un producto (API), máximo 3 visibles"
```

---

### Task 3: Contrato OpenAPI

**Files:**

- Modify: `apps/api/openapi.yaml` (esquemas `HomeSlide`, `HomeSlideInput`, `HomeSlidePatch`; nuevo `HomeSlideProduct`)
- Test: `apps/api/test/openapi.test.ts` (ya valida rutas; correrlo)

**Interfaces:**

- Consumes: forma de `SlideDto` y cuerpos de la Tarea 2.

- [ ] **Step 1: Esquema `HomeSlideProduct`**

Agregar antes de `HomeSlideInput:`:

```yaml
HomeSlideProduct:
  type: object
  description: Producto vinculado a una diapositiva (datos del catálogo).
  required: [id, slug, name, summary, price, compareAtPrice, priceVaries, onSale, image]
  properties:
    id: { type: string, format: uuid }
    slug: { type: string }
    name: { type: string }
    summary: { type: [string, "null"] }
    price: { type: [integer, "null"], description: Menor precio entre las variantes activas }
    compareAtPrice: { type: [integer, "null"] }
    priceVaries: { type: boolean, description: true = el precio es un «desde» }
    onSale: { type: boolean }
    image:
      oneOf:
        - type: "null"
        - type: object
          required: [url, alt, width, height]
          properties:
            url: { type: string }
            alt: { type: string }
            width: { type: [integer, "null"] }
            height: { type: [integer, "null"] }
    visible:
      type: boolean
      description: Solo en /admin/home-slides. false = la tienda no muestra la diapositiva.
```

- [ ] **Step 2: `HomeSlide`**

Agregar `product` a `required` y a `properties`; los cinco textos pasan a admitir null:

```yaml
title: { type: [string, "null"], description: Con producto, null = nombre del producto }
highlight:
  type: [string, "null"]
  description: Palabras destacadas en la tarjeta inclinada; con producto se muestra el precio
body: { type: [string, "null"], description: Con producto, null = resumen del producto }
primaryLabel: { type: [string, "null"], description: Con producto, null = «Ver producto» }
primaryHref: { type: [string, "null"], description: Ruta interna; con producto se ignora }
product:
  oneOf: [{ $ref: "#/components/schemas/HomeSlideProduct" }, { type: "null" }]
```

- [ ] **Step 3: `HomeSlideInput` y `HomeSlidePatch`**

`HomeSlideInput.required` queda `[eyebrow]`, con la descripción del esquema: «Sin productId, title, highlight, body, primaryLabel y primaryHref son obligatorios.» En ambos esquemas, los cinco textos pasan a `type: [string, "null"]` (mismos `maxLength`) y se agrega:

```yaml
productId:
  type: [string, "null"]
  format: uuid
  description: Producto del catálogo. Máximo 3 diapositivas de producto visibles (422).
```

- [ ] **Step 4: Correr el contrato**

Run: `pnpm --filter @totalkids/api exec vitest run test/openapi.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/openapi.yaml
git commit -m "Portada: contrato de diapositivas de producto"
```

---

### Task 4: Web — dominio y traducción de la API

**Files:**

- Modify: `apps/web/src/features/home/domain/home-slide.ts`
- Modify: `apps/web/src/features/home/infrastructure/home-content-api.ts`
- Test: `apps/web/src/features/home/infrastructure/home-content-api.test.ts`
- Test: `apps/web/src/features/home/domain/home-slide.test.ts` (crear)

**Interfaces:**

- Produces:

```ts
export const PRODUCT_SLIDES_MAX = 3;
export interface SlideProduct {
  id: string;
  slug: string;
  name: string;
  summary: string | null;
  price: number | null;
  compareAtPrice: number | null;
  priceVaries: boolean;
  onSale: boolean;
  image: { src: string; alt: string; width: number | null; height: number | null } | null;
  /** true en la tienda; en el panel, si el producto se ve en la tienda. */
  visible: boolean;
}
// HomeSlide: title/highlight/body/primaryLabel/primaryHref: string | null; product: SlideProduct | null
export function productPriceLabel(p: Pick<SlideProduct, "price" | "priceVaries">): string;
export function formatSlidePrice(amount: number): string;
export function slideHeading(slide: HomeSlide): string;
export const productPath: (slug: string) => `/producto/${string}`;
```

- [ ] **Step 1: Tests que fallan**

Crear `apps/web/src/features/home/domain/home-slide.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import { productPriceLabel, slideHeading, type HomeSlide } from "./home-slide";

const base: HomeSlide = {
  id: "s1",
  sortOrder: 1,
  active: true,
  eyebrow: "Nuevo",
  title: null,
  highlight: null,
  body: null,
  primaryLabel: null,
  primaryHref: null,
  secondaryLabel: null,
  secondaryHref: null,
  bubble: null,
  tint: "amarillo",
  illustration: null,
  image: null,
  product: {
    id: "p1",
    slug: "mesa",
    name: "Mesa Montessori",
    summary: null,
    price: 129_990,
    compareAtPrice: null,
    priceVaries: true,
    onSale: false,
    image: null,
    visible: true,
  },
};

describe("home-slide", () => {
  it("precio: desde, fijo o por consultar", () => {
    expect(productPriceLabel({ price: 129_990, priceVaries: true })).toBe("Desde $129.990");
    expect(productPriceLabel({ price: 129_990, priceVaries: false })).toBe("$129.990");
    expect(productPriceLabel({ price: null, priceVaries: false })).toBe("Consultar precio");
  });

  it("título del panel: el propio o el del producto", () => {
    expect(slideHeading(base)).toBe("Mesa Montessori");
    expect(slideHeading({ ...base, title: "Nueva", highlight: "mesa" })).toBe("Nueva mesa");
  });
});
```

En `home-content-api.test.ts`, agregar `product: null` al objeto `slide` y este caso:

```ts
it("diapositiva de producto: textos null, foto del producto por /uploads", () => {
  const withProduct = {
    ...slide,
    title: null,
    highlight: null,
    body: null,
    primaryLabel: null,
    primaryHref: null,
    image: null,
    product: {
      id: "0195f3a0-0000-7000-8000-0000000000aa",
      slug: "mesa",
      name: "Mesa",
      summary: null,
      price: 129990,
      compareAtPrice: null,
      priceVaries: false,
      onSale: false,
      image: { url: `${API}/uploads/products/m.webp`, alt: "Mesa", width: 800, height: 600 },
      visible: false,
    },
  };
  const home = toHomeContent({ slides: [withProduct], showWorkshopMap: true }, API);
  expect(home?.slides[0]).toMatchObject({ title: null, primaryHref: null });
  expect(home?.slides[0]?.product?.image?.src).toBe("/uploads/products/m.webp");
  expect(home?.slides[0]?.product?.visible).toBe(false);
  // Sin `visible` (tienda) cuenta como visible.
  const store = { ...withProduct, product: { ...withProduct.product, visible: undefined } };
  expect(
    toHomeContent({ slides: [store], showWorkshopMap: true }, API)?.slides[0]?.product?.visible,
  ).toBe(true);
});
```

- [ ] **Step 2: Correr y ver que fallan**

Run: `pnpm --filter @totalkids/web exec vitest run src/features/home`
Expected: FAIL (`productPriceLabel` no existe; `product` no se lee).

- [ ] **Step 3: Dominio (`home-slide.ts`)**

Después de `HOME_SLIDES_MAX`:

```ts
/** Diapositivas de producto visibles a la vez (lo controla también la API). */
export const PRODUCT_SLIDES_MAX = 3;

export interface SlideProduct {
  id: string;
  slug: string;
  name: string;
  summary: string | null;
  price: number | null;
  compareAtPrice: number | null;
  priceVaries: boolean;
  onSale: boolean;
  image: { src: string; alt: string; width: number | null; height: number | null } | null;
  /** true en la tienda; en el panel, si el producto se ve en la tienda. */
  visible: boolean;
}
```

En `HomeSlide`: `title`, `highlight`, `body`, `primaryLabel`, `primaryHref` pasan a `string | null`, y se agrega `product: SlideProduct | null;` (comentario: «Producto vinculado: sus datos reemplazan a los textos vacíos.»).

Al final:

```ts
const CLP = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
});

export const formatSlidePrice = (amount: number) => CLP.format(amount);

/** «Desde $129.990», «$129.990» o «Consultar precio». */
export function productPriceLabel(p: Pick<SlideProduct, "price" | "priceVaries">): string {
  if (p.price === null) return "Consultar precio";
  return p.priceVaries ? `Desde ${formatSlidePrice(p.price)}` : formatSlidePrice(p.price);
}

/** Ficha del producto en la tienda. */
export const productPath = (slug: string) => `/producto/${slug}` as const;

/** Nombre de la diapositiva en el panel: su título o el del producto. */
export function slideHeading(slide: HomeSlide): string {
  return `${slide.title ?? slide.product?.name ?? ""} ${slide.highlight ?? ""}`.trim();
}
```

Si `formatSlidePrice(129990)` da «$129.990» con espacio fino según la versión de ICU, usar en los tests el mismo `Intl` en vez del literal. Verificar con el test de la Step 1.

- [ ] **Step 4: Traducción (`home-content-api.ts`)**

```ts
const ApiImage = z
  .object({ url: z.string(), alt: z.string(), width: nullableInt, height: nullableInt })
  .nullable();

const ApiProduct = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  summary: z.string().nullable(),
  price: z.number().int().nullable(),
  compareAtPrice: z.number().int().nullable(),
  priceVaries: z.boolean(),
  onSale: z.boolean(),
  image: ApiImage,
  visible: z.boolean().optional(),
});
```

En `ApiSlide`: `image: ApiImage`, los cinco textos con `.nullable()`, y `product: ApiProduct.nullable().catch(null)`.

Agregar:

```ts
const toImage = (image: z.infer<typeof ApiImage>, apiUrl: string) =>
  image
    ? {
        src: uploadSrc(image.url, apiUrl),
        alt: image.alt,
        width: image.width,
        height: image.height,
      }
    : null;
```

En `toSlide`: usar `image: toImage(s.image, apiUrl)`, `primaryHref: s.primaryHref === null ? null : isInternalPath(s.primaryHref) ? s.primaryHref : "/catalogo"`, y:

```ts
    product: s.product
      ? {
          id: s.product.id,
          slug: s.product.slug,
          name: s.product.name,
          summary: s.product.summary,
          price: s.product.price,
          compareAtPrice: s.product.compareAtPrice,
          priceVaries: s.product.priceVaries,
          onSale: s.product.onSale,
          image: toImage(s.product.image, apiUrl),
          visible: s.product.visible ?? true,
        }
      : null,
```

- [ ] **Step 5: Correr los tests y el typecheck**

Run: `pnpm --filter @totalkids/web exec vitest run src/features/home && pnpm --filter @totalkids/web typecheck`
Expected: tests PASS. El typecheck falla en `hero.tsx`, `home-admin-screen.tsx`, `slide-form.tsx` y `home-actions.ts` (textos ahora `string | null`): se arreglan en las Tareas 5 y 6. Commit junto con la Tarea 5.

---

### Task 5: Tienda — carrusel con diapositivas de producto

**Files:**

- Modify: `apps/web/src/features/home/ui/sections/hero.tsx`
- Test: `apps/web/src/features/home/ui/sections/hero.test.ts` (crear; `heroSlideFrom` es una función pura)

**Interfaces:**

- Consumes: `HomeSlide`, `productPriceLabel`, `formatSlidePrice`, `productPath` (Tarea 4).
- Produces: `HeroSlideData.strike?: string` (precio anterior tachado).

- [ ] **Step 1: Test que falla**

```ts
import { describe, expect, it } from "vitest";

import type { HomeSlide } from "../../domain/home-slide";
import { heroSlideFrom } from "./hero";

const product = {
  id: "p1",
  slug: "mesa-montessori",
  name: "Mesa Montessori",
  summary: "Pino natural.",
  price: 129_990,
  compareAtPrice: 149_990,
  priceVaries: true,
  onSale: true,
  image: { src: "/uploads/products/m.webp", alt: "Mesa", width: 800, height: 600 },
  visible: true,
};
const slide: HomeSlide = {
  id: "s1",
  sortOrder: 1,
  active: true,
  eyebrow: "Nuevo",
  title: null,
  highlight: null,
  body: null,
  primaryLabel: null,
  primaryHref: null,
  secondaryLabel: null,
  secondaryHref: null,
  bubble: null,
  tint: "verde",
  illustration: "jirafa",
  image: null,
  product,
};

describe("heroSlideFrom con producto", () => {
  it("vacíos: datos del producto, precio en la tarjeta y botón a la ficha", () => {
    const hero = heroSlideFrom(slide);
    expect(hero.title).toBe("Mesa Montessori");
    expect(hero.highlight).toMatch(/^Desde \$/);
    expect(hero.strike).toMatch(/149/);
    expect(hero.body).toBe("Pino natural.");
    expect(hero.primary).toEqual({ href: "/producto/mesa-montessori", label: "Ver producto" });
    expect(hero.photo?.src).toBe("/uploads/products/m.webp");
    expect(hero.Scene).toBeUndefined();
  });

  it("textos y foto propios reemplazan a los del producto", () => {
    const hero = heroSlideFrom({
      ...slide,
      title: "Recién llegada",
      body: "Ven a verla.",
      primaryLabel: "La quiero",
      image: { src: "/uploads/home/x.webp", alt: "Sala", width: 1200, height: 900 },
    });
    expect(hero).toMatchObject({ title: "Recién llegada", body: "Ven a verla." });
    expect(hero.primary.label).toBe("La quiero");
    expect(hero.photo?.src).toBe("/uploads/home/x.webp");
  });

  it("sin precio ni foto: «Consultar precio» y el animalito", () => {
    const hero = heroSlideFrom({
      ...slide,
      product: { ...product, price: null, compareAtPrice: null, onSale: false, image: null },
    });
    expect(hero.highlight).toBe("Consultar precio");
    expect(hero.strike).toBeUndefined();
    expect(hero.Scene).toBeDefined();
  });
});
```

Si importar `hero.tsx` en vitest falla por los componentes SVG o `next/image`, mover `heroSlideFrom`, `SCENES` y `ANIMAL` a `apps/web/src/features/home/ui/sections/hero-slide-data.ts` (sin JSX) y reexportar desde `hero.tsx`; el test importa de `./hero-slide-data`.

- [ ] **Step 2: Correr y ver que falla**

Run: `pnpm --filter @totalkids/web exec vitest run src/features/home/ui/sections/hero.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementar**

En `HeroSlideData` agregar:

```ts
  /** Precio anterior tachado junto al destacado (diapositivas de producto en oferta). */
  strike?: string;
```

Reemplazar `heroSlideFrom`:

```ts
/** Diapositiva editada en el panel (sección Portada) → diapositiva del carrusel. */
export function heroSlideFrom(slide: HomeSlide): HeroSlideData {
  const tint = SLIDE_TINT_CLASS[slide.tint];
  const p = slide.product;
  const photo = slide.image ?? p?.image ?? null;
  const primary = p
    ? { href: productPath(p.slug) as Route, label: slide.primaryLabel ?? "Ver producto" }
    : {
        href: (slide.primaryHref ?? "/catalogo") as Route,
        label: slide.primaryLabel ?? "Ver catálogo",
      };
  return {
    id: slide.id,
    animal: slide.illustration ? ANIMAL[slide.illustration] : "Total Kids",
    background: tint.background,
    eyebrow: slide.eyebrow,
    title: slide.title ?? p?.name ?? "",
    highlight: p ? productPriceLabel(p) : (slide.highlight ?? ""),
    ...(p?.compareAtPrice != null ? { strike: formatSlidePrice(p.compareAtPrice) } : {}),
    highlightClass: tint.highlight,
    body: slide.body ?? p?.summary ?? "",
    primary,
    ...(slide.secondaryLabel && slide.secondaryHref
      ? { secondary: { href: slide.secondaryHref as Route, label: slide.secondaryLabel } }
      : {}),
    bubble: slide.bubble,
    ...(photo ? { photo } : slide.illustration ? { Scene: SCENES[slide.illustration] } : {}),
    sceneLabel: slide.illustration ? SLIDE_ILLUSTRATION_LABEL[slide.illustration] : "",
  };
}
```

(Agregar `formatSlidePrice`, `productPath`, `productPriceLabel` al import de `../../domain/home-slide`.)

En `HeroSlide`, dentro del `<span>` del destacado, después de `{slide.highlight}`:

```tsx
{
  slide.strike ? (
    <s className="ml-2 align-middle text-[0.45em] font-bold text-text-secondary">
      <span className="sr-only">Antes: </span>
      {slide.strike}
    </s>
  ) : null;
}
```

y mostrar el párrafo solo con texto:

```tsx
{
  slide.body ? (
    <p className="max-w-[520px] text-[17px] text-text-body sm:text-[19px]">{slide.body}</p>
  ) : null;
}
```

- [ ] **Step 4: Correr los tests**

Run: `pnpm --filter @totalkids/web exec vitest run src/features/home`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/features/home/domain apps/web/src/features/home/infrastructure/home-content-api.ts apps/web/src/features/home/infrastructure/home-content-api.test.ts apps/web/src/features/home/ui/sections
git commit -m "Portada: la tienda muestra diapositivas de producto (precio, foto y ficha)"
```

(Si el hook de commit corre el typecheck de la web, juntar este commit con el de la Tarea 6.)

---

### Task 6: Panel — alta de diapositiva de producto

**Files:**

- Modify: `apps/web/src/features/home/application/ports.ts`
- Modify: `apps/web/src/features/home/infrastructure/api-home-admin.ts`
- Modify: `apps/web/src/features/home/infrastructure/home-content-api.ts` (traducción de la búsqueda)
- Modify: `apps/web/src/features/home/ui/admin/home-actions.ts`
- Modify: `apps/web/src/features/home/ui/admin/slide-form.tsx`
- Modify: `apps/web/src/features/home/ui/admin/home-admin-screen.tsx`
- Modify: `docs/superpowers/specs/2026-12-14-portada-diapositivas-producto-design.md` (ajuste del buscador)
- Test: `apps/web/src/features/home/infrastructure/home-content-api.test.ts`
- Test: `apps/web/src/features/home/ui/admin/slide-draft.test.ts` (crear)

**Interfaces:**

- Consumes: `HomeSlide.product`, `slideHeading`, `PRODUCT_SLIDES_MAX` (Tarea 4).
- Produces:

```ts
// ports.ts
export interface ProductOption {
  id: string;
  name: string;
  categoryName: string;
  price: number | null;
  published: boolean;
}
// SlideDraft: textos `string | null`, + productId: string | null
// HomeAdmin: + searchProducts(q: string): Promise<ProductOption[]>
// home-content-api.ts
export function toProductOptions(body: unknown): ProductOption[];
// slide-draft.ts (nuevo, puro, extraído de home-actions.ts)
export function toDraft(values: SlideFormValues): { draft: SlideDraft } | { errors: FieldErrors };
```

- [ ] **Step 1: Extraer la validación a un módulo puro y escribir sus tests**

Mover `SlideFormValues`, `squash` y `toDraft` de `home-actions.ts` a `apps/web/src/features/home/ui/admin/slide-draft.ts` (sin `"use server"`); `home-actions.ts` los importa y reexporta el tipo (`export type { SlideFormValues } from "./slide-draft"`). Agregar `productId: string` a `SlideFormValues`.

Crear `slide-draft.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import { toDraft, type SlideFormValues } from "./slide-draft";

const slogan: SlideFormValues = {
  productId: "",
  eyebrow: "Novedades",
  title: "Muebles",
  highlight: "nuevos",
  body: "Texto.",
  primaryLabel: "Ver",
  primaryHref: "/catalogo",
  secondaryLabel: "",
  secondaryHref: "",
  bubble: "",
  tint: "amarillo",
  illustration: "jirafa",
  order: "1",
  active: true,
};

describe("toDraft", () => {
  it("eslogan: los textos siguen siendo obligatorios", () => {
    const result = toDraft({ ...slogan, title: " " });
    expect(result).toEqual({ errors: { title: "Escribe el título." } });
  });

  it("producto: textos vacíos = null; destacado y destino no se envían", () => {
    const result = toDraft({
      ...slogan,
      productId: "0195f3a0-0000-7000-8000-0000000000aa",
      title: "",
      highlight: "",
      body: "",
      primaryLabel: "",
      primaryHref: "",
    });
    expect(result).toMatchObject({
      draft: {
        productId: "0195f3a0-0000-7000-8000-0000000000aa",
        title: null,
        highlight: null,
        body: null,
        primaryLabel: null,
        primaryHref: null,
      },
    });
  });
});
```

En `home-content-api.test.ts` agregar:

```ts
it("opciones de producto del buscador", () => {
  const options = toProductOptions({
    items: [
      { id: "p1", name: "Mesa", status: "active", price: 129990, category: { name: "Mesas" } },
      { id: "p2", name: "Silla", status: "draft", price: null, category: { name: "Sillas" } },
    ],
  });
  expect(options).toEqual([
    { id: "p1", name: "Mesa", categoryName: "Mesas", price: 129990, published: true },
    { id: "p2", name: "Silla", categoryName: "Sillas", price: null, published: false },
  ]);
});
```

- [ ] **Step 2: Correr y ver que fallan**

Run: `pnpm --filter @totalkids/web exec vitest run src/features/home`
Expected: FAIL (`slide-draft` y `toProductOptions` no existen).

- [ ] **Step 3: `toDraft` con producto (`slide-draft.ts`)**

Dentro de `toDraft`, reemplazar el bloque de los cinco textos por:

```ts
const productId = values.productId.trim() || null;
const text = (key: "title" | "body" | "primaryLabel", label: string, max: number) =>
  productId ? optional(key, max) : need(key, label, max);
const eyebrow = need("eyebrow", "la etiqueta superior", SLIDE_LIMITS.eyebrow);
const title = text("title", "el título", SLIDE_LIMITS.title);
// Con producto, la tarjeta inclinada muestra el precio y el botón va a la ficha.
const highlight = productId
  ? null
  : need("highlight", "el texto destacado", SLIDE_LIMITS.highlight);
const body = text("body", "el texto de la diapositiva", SLIDE_LIMITS.body);
const primaryLabel = text("primaryLabel", "el texto del botón", SLIDE_LIMITS.label);
let primaryHref: string | null = null;
if (!productId) {
  primaryHref = values.primaryHref.trim();
  if (!isInternalPath(primaryHref)) {
    errors.primaryHref = "Escribe una página de la tienda que empiece con «/», p. ej. /catalogo.";
  }
}
```

y agregar `productId` al `draft` devuelto.

- [ ] **Step 4: Puerto, adaptador y traducción**

`ports.ts`: en `SlideDraft`, `title`, `highlight`, `body`, `primaryLabel`, `primaryHref` pasan a `string | null`; agregar `productId: string | null;`. Agregar:

```ts
/** Producto para elegir en el alta de una diapositiva de producto. */
export interface ProductOption {
  id: string;
  name: string;
  categoryName: string;
  price: number | null;
  /** Publicado: si no, la diapositiva queda guardada pero no se ve hasta publicarlo. */
  published: boolean;
}
```

y en `HomeAdmin`: `searchProducts(q: string): Promise<ProductOption[]>;`

`home-content-api.ts`:

```ts
const ApiProductOption = z.object({
  id: z.string(),
  name: z.string(),
  status: z.string(),
  price: z.number().int().nullable(),
  category: z.object({ name: z.string() }),
});

/** Resultado de GET /admin/products para el buscador de la Portada. */
export function toProductOptions(body: unknown): ProductOption[] {
  const parsed = z.object({ items: z.array(ApiProductOption) }).safeParse(body);
  if (!parsed.success) throw unavailableError(parsed.error);
  return parsed.data.items.map((p) => ({
    id: p.id,
    name: p.name,
    categoryName: p.category.name,
    price: p.price,
    published: p.status === "active",
  }));
}
```

(Importar `ProductOption` de `../application/ports`.)

`api-home-admin.ts`, dentro de `apiHomeAdmin`:

```ts
  async searchProducts(q) {
    const params = new URLSearchParams({ page: "1", pageSize: "8", q });
    return toProductOptions(await panelGet(`/admin/products?${params.toString()}`));
  },
```

- [ ] **Step 5: Acción del servidor**

En `home-actions.ts`: `SlideForm` (zod) agrega `productId: z.string().max(40)`; `saveSlideAction` lee `productId: formData.get("productId") ?? ""`. Agregar el aviso de alta en `back`: sin cambios (ya redirige a `#diapositiva-<id>`).

- [ ] **Step 6: Formulario**

`slide-form.tsx`:

- Props: `{ slide: HomeSlide | null; nextOrder: number; product?: ProductOption | null }`. Es de producto si `slide?.product` o `product`.
- `EMPTY` agrega `productId: ""`; `valuesOf` usa `slide.title ?? ""` (igual para los otros cuatro textos) y `productId: slide.product?.id ?? ""`. Para un alta de producto, valores iniciales `{ ...EMPTY, productId: product.id, eyebrow: "Nuevo", primaryLabel: "", primaryHref: "", order: String(nextOrder) }`.
- `<input type="hidden" name="productId" value={values.productId} />`.
- Con producto: no se muestran «Texto destacado» ni «Botón principal: lleva a»; arriba del formulario va un recuadro con el nombre del producto (`slide?.product?.name ?? product?.name`). Los campos título, texto y botón usan como `placeholder` el dato del producto (nombre, resumen o «Ver producto») y el `hint` «Vacío = se usa el del producto.».

- [ ] **Step 7: Pantalla del panel**

`home-admin-screen.tsx`:

- Leer `const q = param(searchParams, "buscar").trim().slice(0, 80);` y `const chosenId = param(searchParams, "producto");`. `const options = q ? await homeAdmin.searchProducts(q) : [];` y `const chosen = options.find((o) => o.id === chosenId) ?? null;` (para que `chosen` exista, los enlaces de resultado conservan `buscar`).
- Reemplazar `${deleting.title} ${deleting.highlight}`, `{slide.title} {slide.highlight}` y el `aria-label` por `slideHeading(…)`.
- Contador: `const visibleProducts = home.slides.filter((s) => s.active && s.product).length;` y agregar al texto: `· ${String(visibleProducts)} de ${String(PRODUCT_SLIDES_MAX)} de producto`.
- En el título de cada `SlidePanel`, una etiqueta más: `{slide.product ? "Producto" : "Eslogan"}` con `bg-soft-blue text-brand-blue` y `bg-background text-text-secondary`.
- Si `slide.product && !slide.product.visible`: `<p className="rounded-xl bg-soft-yellow p-4 text-sm font-bold">Oculta en la tienda: el producto no está publicado o está desactivado.</p>` arriba del formulario.
- Texto del recuadro de foto: con producto y sin foto propia, `slide.product.image ? "Sin foto propia: se usa la foto del producto." : "Sin foto propia y el producto no tiene foto."` y, si `product.image`, mostrar esa imagen como vista previa.
- El panel «Nueva diapositiva» pasa a llamarse «Nueva diapositiva de eslogan». Debajo, otro `AdminPanel` con `id="nuevo-producto"` y título «Nueva diapositiva de producto» (solo si quedan cupos de `HOME_SLIDES_MAX`), con:

```tsx
<form method="get" action="/admin/portada" className="flex flex-wrap items-end gap-3">
  <TextField label="Buscar producto" name="buscar" defaultValue={q} hint="Nombre o SKU." />
  <Button type="submit" variant="outline">
    Buscar
  </Button>
</form>;
{
  q && options.length === 0 ? <AdminMuted>No encontramos productos con «{q}».</AdminMuted> : null;
}
<ul className="flex flex-col gap-2">
  {options.map((o) => (
    <li key={o.id}>
      <ButtonLink
        variant={o.id === chosen?.id ? "primary" : "ghost"}
        href={
          `/admin/portada?buscar=${encodeURIComponent(q)}&producto=${encodeURIComponent(o.id)}#nuevo-producto` as Route
        }
      >
        {o.name} · {o.categoryName} · {o.price === null ? "Sin precio" : formatSlidePrice(o.price)}
        {o.published ? "" : " · Borrador"}
      </ButtonLink>
    </li>
  ))}
</ul>;
{
  chosen ? <SlideForm key={chosen.id} slide={null} nextOrder={nextOrder} product={chosen} /> : null;
}
```

(Importar `TextField` de `@/shared/ui/form` y `formatSlidePrice`, `PRODUCT_SLIDES_MAX`, `slideHeading` del dominio.) Si `visibleProducts >= PRODUCT_SLIDES_MAX`, mostrar arriba del buscador: `<AdminMuted>Ya hay 3 diapositivas de producto visibles: la nueva se puede crear oculta (desmarca «Mostrar en la portada»).</AdminMuted>`.

- [ ] **Step 8: Ajustar el spec**

En la sección «Panel» del spec, cambiar la viñeta del buscador para decir que el buscador está en el alta (búsqueda por URL `?buscar=` y elección con `?producto=`), y agregar en «Fuera de alcance»: «Cambiar el producto de una diapositiva ya creada (se crea otra).»

- [ ] **Step 9: Verificación completa**

Run (desde la raíz): `pnpm typecheck && pnpm lint && pnpm test`
Expected: typecheck y eslint sin errores; prettier solo con los 3 avisos previos (`catalogo-externo-junji.json` y 2 docs de panel-navegacion); todos los tests en verde.

Prueba manual con `pnpm dev` y la API local: en `/admin/portada`, buscar «mesa», elegir un resultado, crear la diapositiva con textos vacíos, ver en `/` el nombre, «Desde $…», la foto y el botón «Ver producto»; intentar una 4.ª visible y ver el error en la tarjeta.

- [ ] **Step 10: Commit**

```bash
git add apps/web/src/features/home docs/superpowers/specs/2026-12-14-portada-diapositivas-producto-design.md
git commit -m "Portada: el panel crea diapositivas de producto con buscador y límite de 3"
```
