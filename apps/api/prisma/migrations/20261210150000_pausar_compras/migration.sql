-- Interruptor del panel para pausar las compras (la tienda queda solo de vitrina).
ALTER TABLE "settings" ADD COLUMN "purchases_enabled" BOOLEAN NOT NULL DEFAULT true;
