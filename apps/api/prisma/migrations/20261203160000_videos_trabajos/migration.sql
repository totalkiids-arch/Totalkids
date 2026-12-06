-- Trabajos realizados: además de fotos, el panel sube videos (MP4/MOV o WebM).
CREATE TYPE "WorkMediaKind" AS ENUM ('image', 'video');

ALTER TABLE "work_photos" ADD COLUMN "kind" "WorkMediaKind" NOT NULL DEFAULT 'image';
