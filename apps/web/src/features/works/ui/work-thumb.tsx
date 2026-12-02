import Image from "next/image";

/**
 * Las fotos de la API llegan como "/uploads/…" (rewrite de Next hacia la API):
 * son locales para next/image, que las optimiza (WebP/AVIF al ancho pedido)
 * sin configuración extra. Una URL absoluta (otro almacenamiento) se muestra
 * tal cual, porque next/image solo optimiza orígenes declarados en remotePatterns.
 */
export const optimizable = (src: string) => src.startsWith("/");

/** Miniatura de la lista del panel (primera foto del trabajo), o un recuadro vacío. */
export function WorkThumb({ photo }: { photo: { src: string; alt: string } | null }) {
  if (!photo) {
    return (
      <span className="flex h-14 w-20 items-center justify-center rounded-md bg-cream text-xs font-bold text-text-secondary">
        Sin fotos
      </span>
    );
  }
  return (
    <Image
      src={photo.src}
      alt={photo.alt}
      width={80}
      height={56}
      sizes="80px"
      unoptimized={!optimizable(photo.src)}
      className="h-14 w-20 rounded-md object-cover"
    />
  );
}
