-- Monitoreo: vistas de la tienda por día de Chile y página. Solo conteos, sin
-- datos del visitante (ni IP ni cookies).
CREATE TABLE "page_views_daily" (
    "day" DATE NOT NULL,
    "path" VARCHAR(160) NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "page_views_daily_pkey" PRIMARY KEY ("day","path")
);

ALTER TABLE "page_views_daily" ADD CONSTRAINT "page_views_daily_views_non_negative" CHECK ("views" >= 0);
ALTER TABLE "page_views_daily" ADD CONSTRAINT "page_views_daily_path_shape" CHECK ("path" ~ '^/[a-z0-9/-]*$');

-- El reporte suma por rango de días.
CREATE INDEX "page_views_daily_day_idx" ON "page_views_daily" ("day");
