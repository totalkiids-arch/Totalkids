-- Monitoreo: visitas (la primera página de cada pestaña del navegador). Se
-- suman en la fila de la página por la que se entró. Solo conteos, sin datos
-- del visitante (ni IP ni cookies).
ALTER TABLE "page_views_daily" ADD COLUMN "visits" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "page_views_daily" ADD CONSTRAINT "page_views_daily_visits_non_negative" CHECK ("visits" >= 0);
