-- Totalmuebles emite la boleta y la factura de cada pedido: el panel registra
-- el folio de cualquiera de las dos. El SII numera cada tipo de documento por
-- separado, así que el folio no se repite dentro de su tipo (sí entre tipos).
DROP INDEX "orders_invoice_folio_key";
CREATE UNIQUE INDEX "orders_invoice_folio_key" ON "orders" ("tax_document", "invoice_folio") WHERE "invoice_folio" IS NOT NULL;

ALTER TABLE "orders" DROP CONSTRAINT "orders_invoice_folio_rules";
ALTER TABLE "orders" ADD CONSTRAINT "orders_invoice_folio_rules" CHECK (
  "invoice_folio" IS NULL
  OR (
    "paid_at" IS NOT NULL
    AND length(trim("invoice_folio")) > 0
    AND "invoice_issued_at" IS NOT NULL
    AND "invoice_issued_by_label" IS NOT NULL
  )
);
