-- Catálogo externo Línea JUNJI: muebles de otros fabricantes como referencia
-- interna del panel. Solo datos públicos del producto; la foto se enlaza.

-- CreateEnum
CREATE TYPE "external_source" AS ENUM ('montessori_kids', 'clic_innova', 'mobiland', 'bracace');

-- CreateEnum
CREATE TYPE "external_product_status" AS ENUM ('new', 'reviewed', 'imported', 'discarded', 'gone');

-- CreateEnum
CREATE TYPE "external_sync_status" AS ENUM ('ok', 'error', 'blocked');

-- CreateTable
CREATE TABLE "external_products" (
    "id" UUID NOT NULL,
    "source" "external_source" NOT NULL,
    "external_id" VARCHAR(160) NOT NULL,
    "url" VARCHAR(500) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "origin_category" VARCHAR(120),
    "sku" VARCHAR(80),
    "price" INTEGER,
    "previous_price" INTEGER,
    "currency" CHAR(3) NOT NULL DEFAULT 'CLP',
    "price_note" VARCHAR(120),
    "dimensions" VARCHAR(200),
    "materials" VARCHAR(200),
    "image_url" VARCHAR(500),
    "status" "external_product_status" NOT NULL DEFAULT 'new',
    "first_seen_at" TIMESTAMPTZ(3) NOT NULL,
    "last_seen_at" TIMESTAMPTZ(3) NOT NULL,
    "price_changed_at" TIMESTAMPTZ(3),
    "imported_product_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "external_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "external_price_changes" (
    "id" UUID NOT NULL,
    "external_product_id" UUID NOT NULL,
    "price" INTEGER,
    "observed_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "external_price_changes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "external_sync_runs" (
    "id" UUID NOT NULL,
    "source" "external_source" NOT NULL,
    "started_at" TIMESTAMPTZ(3) NOT NULL,
    "finished_at" TIMESTAMPTZ(3) NOT NULL,
    "status" "external_sync_status" NOT NULL,
    "found" INTEGER NOT NULL DEFAULT 0,
    "created" INTEGER NOT NULL DEFAULT 0,
    "updated" INTEGER NOT NULL DEFAULT 0,
    "gone" INTEGER NOT NULL DEFAULT 0,
    "error" VARCHAR(500),

    CONSTRAINT "external_sync_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "external_products_status_idx" ON "external_products"("status");

-- CreateIndex
CREATE INDEX "external_products_source_status_idx" ON "external_products"("source", "status");

-- CreateIndex
CREATE UNIQUE INDEX "external_products_source_external_id_key" ON "external_products"("source", "external_id");

-- CreateIndex
CREATE INDEX "external_price_changes_external_product_id_observed_at_idx" ON "external_price_changes"("external_product_id", "observed_at");

-- CreateIndex
CREATE INDEX "external_sync_runs_source_started_at_idx" ON "external_sync_runs"("source", "started_at");

-- AddForeignKey
ALTER TABLE "external_products" ADD CONSTRAINT "external_products_imported_product_id_fkey" FOREIGN KEY ("imported_product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "external_price_changes" ADD CONSTRAINT "external_price_changes_external_product_id_fkey" FOREIGN KEY ("external_product_id") REFERENCES "external_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Integridad: precios positivos (null = a cotizar), enlaces https y conteos sin negativos.
ALTER TABLE "external_products" ADD CONSTRAINT "external_products_price_positive" CHECK ("price" IS NULL OR "price" > 0);
ALTER TABLE "external_products" ADD CONSTRAINT "external_products_previous_price_positive" CHECK ("previous_price" IS NULL OR "previous_price" > 0);
ALTER TABLE "external_products" ADD CONSTRAINT "external_products_url_https" CHECK ("url" LIKE 'https://%');
ALTER TABLE "external_products" ADD CONSTRAINT "external_products_image_https" CHECK ("image_url" IS NULL OR "image_url" LIKE 'https://%');
ALTER TABLE "external_products" ADD CONSTRAINT "external_products_name_present" CHECK (length(trim("name")) > 0);
ALTER TABLE "external_products" ADD CONSTRAINT "external_products_seen_order" CHECK ("last_seen_at" >= "first_seen_at");
ALTER TABLE "external_price_changes" ADD CONSTRAINT "external_price_changes_price_positive" CHECK ("price" IS NULL OR "price" > 0);
ALTER TABLE "external_sync_runs" ADD CONSTRAINT "external_sync_runs_counts" CHECK ("found" >= 0 AND "created" >= 0 AND "updated" >= 0 AND "gone" >= 0);
ALTER TABLE "external_sync_runs" ADD CONSTRAINT "external_sync_runs_order" CHECK ("finished_at" >= "started_at");
