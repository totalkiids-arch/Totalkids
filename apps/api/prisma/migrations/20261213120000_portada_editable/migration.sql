-- Portada editable desde el panel: diapositivas del carrusel y el mapa del taller.

CREATE TABLE "home_slides" (
    "id" UUID NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 1,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "eyebrow" VARCHAR(60) NOT NULL,
    "title" VARCHAR(60) NOT NULL,
    "highlight" VARCHAR(40) NOT NULL,
    "body" VARCHAR(300) NOT NULL,
    "primary_label" VARCHAR(40) NOT NULL,
    "primary_href" VARCHAR(200) NOT NULL,
    "secondary_label" VARCHAR(40),
    "secondary_href" VARCHAR(200),
    "bubble" VARCHAR(80),
    "tint" VARCHAR(20) NOT NULL DEFAULT 'amarillo',
    "illustration" VARCHAR(20),
    "image_url" VARCHAR(500),
    "image_alt" VARCHAR(160),
    "image_width" INTEGER,
    "image_height" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "home_slides_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "home_slides_active_sort_order_idx" ON "home_slides"("active", "sort_order");

ALTER TABLE "settings" ADD COLUMN "show_workshop_map" BOOLEAN NOT NULL DEFAULT true;

-- Las 5 diapositivas que la portada tenía fijas en el código, para editarlas desde el panel.
INSERT INTO "home_slides" ("id", "sort_order", "eyebrow", "title", "highlight", "body", "primary_label", "primary_href", "secondary_label", "secondary_href", "bubble", "tint", "illustration", "updated_at") VALUES
  (gen_random_uuid(), 1, 'Mobiliario infantil · Hogar y educación', 'Muebles que invitan a', 'aprender jugando', 'Mesas, camas casita, libreros frontales y organizadores a la altura de los niños, pensados para que exploren, ordenen y crezcan con autonomía.', 'Ver catálogo', '/catalogo', 'Cotizar para jardines', '/servicios/solicitar', '¡Le doy color a tu librero!', 'amarillo', 'jirafa', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 2, 'Camas y cunas', 'Camas casita para', 'soñar en grande', 'Estructuras de madera a ras de suelo para que suban y bajen solos, con un techo que convierte la hora de dormir en juego.', 'Ver cunas y camas', '/catalogo/cunas', NULL, NULL, '¡Tac, tac! Techo listo.', 'rojo', 'leon', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 3, 'Mesas y sillas', 'Mesas y sillas', 'a su medida', 'Alturas pensadas para cada edad: pies en el suelo y espalda apoyada para dibujar, comer y armar.', 'Ver mesas', '/catalogo/mesas', NULL, NULL, '¡Pinto con la trompa!', 'verde', 'elefante', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 4, 'Almacenamiento', 'Cada juguete', 'en su lugar', 'Cubos y baúles a su alcance para que ordenar sea parte del juego.', 'Ver almacenamiento', '/catalogo/almacenamiento', NULL, NULL, 'Este cubo va aquí.', 'morado', 'oso', CURRENT_TIMESTAMP),
  (gen_random_uuid(), 5, 'Jardines y colegios', 'Equipamos salas', 'de punta a punta', 'Mesas, sillas y libreros resistentes para jardines infantiles, salas cuna y colegios, con cotización a medida.', 'Cotizar para mi institución', '/servicios/solicitar', 'Ver línea JUNJI', '/catalogo/junji', 'Lijo bien los bordes.', 'azul', 'mono', CURRENT_TIMESTAMP);
