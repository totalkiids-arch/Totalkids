import Image from "next/image";

import type { WorkPhoto } from "../domain/work";

/**
 * Foto o video de un trabajo dentro de un marco con `position: relative`.
 *
 * - Foto: next/image. Las de la API llegan como "/uploads/…" (rewrite de Next
 *   hacia la API): son locales y next/image las optimiza. Una URL absoluta (otro
 *   almacenamiento) se muestra tal cual: next/image solo optimiza orígenes de
 *   remotePatterns.
 * - Video: <video> nativo. En una vista previa (`preview`) se ve el primer cuadro,
 *   sin sonido ni controles, con un botón de «play» dibujado; en la galería lleva
 *   controles. Nunca se reproduce solo: preload="metadata" pide solo el
 *   comienzo (para el primer cuadro) y, con `loading="lazy"`, preload="none" no
 *   pide nada (se ven el fondo y el botón de «play»).
 */
export function WorkMedia({
  media,
  sizes,
  fit = "cover",
  preview = false,
  loading,
  className = "",
}: {
  media: Pick<WorkPhoto, "kind" | "src" | "alt">;
  sizes: string;
  fit?: "cover" | "contain";
  preview?: boolean;
  loading?: "lazy" | "eager";
  className?: string;
}) {
  const objectFit = fit === "cover" ? "object-cover" : "object-contain";
  if (media.kind === "video") {
    return (
      <>
        <video
          // #t=0.1: el navegador muestra el primer cuadro como portada.
          src={preview ? `${media.src}#t=0.1` : media.src}
          aria-label={media.alt}
          preload={loading === "lazy" ? "none" : "metadata"}
          playsInline
          muted={preview}
          controls={!preview}
          className={`absolute inset-0 size-full bg-brand-navy ${objectFit} ${className}`}
        />
        {preview ? <PlayBadge /> : null}
      </>
    );
  }
  return (
    <Image
      src={media.src}
      alt={media.alt}
      fill
      sizes={sizes}
      loading={loading}
      unoptimized={!media.src.startsWith("/")}
      className={`${objectFit} ${className}`}
    />
  );
}

/** Marca de video sobre una vista previa. */
function PlayBadge() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
    >
      <span className="flex size-12 items-center justify-center rounded-full bg-brand-navy/80 text-white shadow-lg">
        <svg viewBox="0 0 24 24" className="ml-0.5 size-6" fill="currentColor">
          <path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5Z" />
        </svg>
      </span>
    </span>
  );
}
