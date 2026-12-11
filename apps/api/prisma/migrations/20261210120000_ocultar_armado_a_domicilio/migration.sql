-- Se deja de ofrecer "Armado a domicilio" en la ficha de producto.
-- El extra y sus vínculos se conservan: basta volver a marcarlo disponible para ofrecerlo de nuevo.
UPDATE "extras" SET "available" = false, "updated_at" = now() WHERE "code" = 'armado';
