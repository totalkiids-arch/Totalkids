-- Revisión de sitios del catálogo externo pedida desde el panel («Revisar ahora»).
CREATE TYPE "external_sync_request_status" AS ENUM ('queued', 'running', 'done', 'failed');

CREATE TABLE "external_sync_requests" (
    "id" UUID NOT NULL,
    "source" "external_source" NOT NULL,
    "status" "external_sync_request_status" NOT NULL DEFAULT 'queued',
    "requested_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "requested_by" UUID,
    "started_at" TIMESTAMPTZ(3),
    "finished_at" TIMESTAMPTZ(3),

    CONSTRAINT "external_sync_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "external_sync_requests_status_requested_at_idx" ON "external_sync_requests"("status", "requested_at");

-- Una sola revisión pedida o en curso por sitio: dos clics no la duplican.
CREATE UNIQUE INDEX "external_sync_requests_one_active_per_source" ON "external_sync_requests" ("source")
  WHERE "status" IN ('queued', 'running');
