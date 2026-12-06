import type { WorkPhoto } from "../domain/work";
import { WorkMedia } from "./work-media";

/** Miniatura de la lista del panel (primera foto o video del trabajo), o un recuadro vacío. */
export function WorkThumb({ photo }: { photo: Pick<WorkPhoto, "kind" | "src" | "alt"> | null }) {
  if (!photo) {
    return (
      <span className="flex h-14 w-20 items-center justify-center rounded-md bg-cream text-xs font-bold text-text-secondary">
        Sin fotos
      </span>
    );
  }
  return (
    <span className="relative block h-14 w-20 overflow-hidden rounded-md bg-cream">
      <WorkMedia media={photo} sizes="80px" preview />
    </span>
  );
}
