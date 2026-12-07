-- Catálogo externo: se suman cuatro sitios de muebles infantiles para el hogar
-- y cada mueble guarda su descripción, todas sus fotos (enlazadas) y sus
-- detalles. Todo es referencia interna del panel: nada se muestra en la tienda.
ALTER TYPE "external_source" ADD VALUE 'monchy';
ALTER TYPE "external_source" ADD VALUE 'crella';
ALTER TYPE "external_source" ADD VALUE 'moos';
ALTER TYPE "external_source" ADD VALUE 'kids_space';

ALTER TABLE "external_products" ADD COLUMN "image_urls" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "description" TEXT,
ADD COLUMN "details" JSONB;
