-- Boleta o factura en PDF del pedido, subida en el panel y enviada al comprador.

-- AlterEnum
ALTER TYPE "email_event" ADD VALUE 'order_document';

-- CreateTable
CREATE TABLE "order_documents" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "file_name" VARCHAR(160) NOT NULL,
    "content" BYTEA NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "uploaded_at" TIMESTAMPTZ(3) NOT NULL,
    "uploaded_by_label" VARCHAR(120) NOT NULL,

    CONSTRAINT "order_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "order_documents_order_id_key" ON "order_documents"("order_id");

-- AddForeignKey
ALTER TABLE "order_documents" ADD CONSTRAINT "order_documents_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

