-- Máscara de color de una foto de producto: la zona (p. ej. la cubierta) que la
-- tienda pinta con el color de la variante elegida. La marca el panel.
ALTER TABLE "product_images" ADD COLUMN "mask_url" VARCHAR(500);
