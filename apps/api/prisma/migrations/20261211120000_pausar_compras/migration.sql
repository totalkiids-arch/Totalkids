-- Interruptor de compras en línea, administrado desde el panel.
ALTER TABLE "settings"
  ADD COLUMN "purchases_enabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "purchases_paused_message" VARCHAR(300);
