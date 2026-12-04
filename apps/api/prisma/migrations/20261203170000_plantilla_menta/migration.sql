-- Plantilla «Menta» (solo de color): se suma a las plantillas permitidas.
ALTER TABLE "settings" DROP CONSTRAINT "settings_active_theme_known";
ALTER TABLE "settings" ADD CONSTRAINT "settings_active_theme_known" CHECK (
  "active_theme" IN ('clasica', 'navidad', 'pascua', 'ano-nuevo', 'fiestas-patrias', 'invierno', 'primavera', 'menta')
);
