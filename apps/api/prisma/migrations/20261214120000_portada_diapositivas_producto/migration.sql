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
