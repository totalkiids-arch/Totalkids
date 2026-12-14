-- Color de la píldora de cada categoría en el encabezado de la tienda.
-- null = la tienda le asigna uno libre de la paleta.
ALTER TABLE "categories" ADD COLUMN "color" VARCHAR(20);

-- Las categorías de partida conservan el color que ya tenían.
UPDATE "categories" SET "color" = CASE "slug"
  WHEN 'cunas' THEN 'purple'
  WHEN 'mesas' THEN 'blue'
  WHEN 'sillas' THEN 'red'
  WHEN 'mudadores' THEN 'green'
  WHEN 'almacenamiento' THEN 'yellow'
  WHEN 'montessori-pikler' THEN 'navy'
  WHEN 'junji' THEN 'outline'
END
WHERE "slug" IN ('cunas', 'mesas', 'sillas', 'mudadores', 'almacenamiento', 'montessori-pikler', 'junji');
