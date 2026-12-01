-- Trabajos realizados: fotos de salas, jardines y dormitorios que el panel
-- publica en el inicio de la tienda. Un trabajo tiene de 0 a 8 fotos (la
-- tienda solo muestra los que tienen al menos una); el tope lo aplica la API.

-- CreateTable
CREATE TABLE "works" (
    "id" UUID NOT NULL,
    "title" VARCHAR(80) NOT NULL,
    "description" VARCHAR(300),
    "commune" VARCHAR(60),
    "sort_order" INTEGER NOT NULL DEFAULT 1,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "works_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "work_photos" (
    "id" UUID NOT NULL,
    "work_id" UUID NOT NULL,
    "url" VARCHAR(500) NOT NULL,
    "alt" VARCHAR(160) NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "work_photos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "works_active_sort_order_idx" ON "works"("active", "sort_order");

-- CreateIndex
CREATE INDEX "work_photos_work_id_sort_order_idx" ON "work_photos"("work_id", "sort_order");

-- AddForeignKey
ALTER TABLE "work_photos" ADD CONSTRAINT "work_photos_work_id_fkey" FOREIGN KEY ("work_id") REFERENCES "works"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Reglas que Prisma no expresa (mismos rangos que la API).
ALTER TABLE "works" ADD CONSTRAINT "works_title_not_blank" CHECK (btrim("title") <> '');
ALTER TABLE "works" ADD CONSTRAINT "works_order_range" CHECK ("sort_order" BETWEEN 1 AND 99);
ALTER TABLE "work_photos" ADD CONSTRAINT "work_photos_alt_not_blank" CHECK (btrim("alt") <> '');
ALTER TABLE "work_photos" ADD CONSTRAINT "work_photos_order_positive" CHECK ("sort_order" >= 0);
