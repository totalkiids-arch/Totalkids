import { SectionHeading } from "@/shared/ui/section-heading";

import { listPublishedWorks } from "../container";
import { WorksGallery } from "./works-gallery";

/**
 * Tienda · Nuestros trabajos (inicio): hasta 6 trabajos activos con fotos, en
 * el orden del panel. Sin trabajos (o si la API no responde) no se muestra nada
 * y el resto del inicio sigue igual.
 */
export async function StoreWorks() {
  const works = await listPublishedWorks();
  if (works.length === 0) return null;
  return (
    <section aria-labelledby="trabajos" className="mx-auto max-w-7xl px-4 pt-12 pb-6 sm:px-6">
      <SectionHeading
        id="trabajos"
        eyebrow="Hecho por Total Kids"
        eyebrowTone="green"
        title="Nuestros trabajos"
        aside={
          <p className="max-w-md text-text-secondary">
            Salas, jardines y dormitorios que ya equipamos. Toca uno para ver sus fotos.
          </p>
        }
      />
      <WorksGallery works={works} />
    </section>
  );
}
