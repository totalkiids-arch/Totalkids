-- «Nuestros clientes» editable desde el panel: logos de las instituciones que compran a Total Kids.

CREATE TABLE "client_logos" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 1,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "image_url" VARCHAR(500) NOT NULL,
    "image_width" INTEGER,
    "image_height" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "client_logos_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "client_logos_active_sort_order_idx" ON "client_logos"("active", "sort_order");

-- Los 9 logos que la portada tenía fijos en el código. Sus archivos quedan en
-- la carpeta pública de la tienda (apps/web/public/clientes), no en el almacenamiento.
INSERT INTO "client_logos" ("id", "name", "sort_order", "image_url", "image_width", "image_height", "updated_at") VALUES
  (gen_random_uuid(), 'Temuco, Municipio Ciudadano', 1, '/clientes/temuco-municipio-ciudadano.webp', 341, 220, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Municipalidad de Nueva Imperial', 2, '/clientes/nueva-imperial.webp', 190, 148, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Municipalidad de Temuco', 3, '/clientes/temuco.webp', 210, 212, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Municipalidad de Curarrehue', 4, '/clientes/curarrehue.webp', 203, 220, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Municipalidad de Traiguén', 5, '/clientes/traiguen.webp', 211, 189, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Municipalidad de Loncoche', 6, '/clientes/loncoche.webp', 220, 220, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Ilustre Municipalidad de Angol', 7, '/clientes/angol.webp', 293, 113, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Municipalidad de Perquenco', 8, '/clientes/perquenco.webp', 209, 209, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'Universidad de La Frontera', 9, '/clientes/ufro.webp', 266, 220, CURRENT_TIMESTAMP);
