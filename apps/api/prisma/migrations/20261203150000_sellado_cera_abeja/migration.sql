-- Productos sellados con cera de abeja: el panel lo marca por producto y la
-- ficha muestra el sello y la explicación.
ALTER TABLE "products" ADD COLUMN "beeswax_finish" BOOLEAN NOT NULL DEFAULT false;

-- Hasta ahora el sello salía en todos los muebles de madera: se conservan así.
UPDATE "products" SET "beeswax_finish" = true WHERE 'madera' = ANY ("materials");
