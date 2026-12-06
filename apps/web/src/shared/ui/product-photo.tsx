import Image from "next/image";

import { Tito } from "@/shared/ui/brand/tito";

interface ProductPhotoProps {
  /** Foto del producto (la tienda y el carrito); null muestra «Foto pronto». */
  image: { src: string; alt: string } | null;
  /** Ancho que ocupa en pantalla, para que next/image elija el tamaño. */
  sizes: string;
  /** Precarga la foto (la principal de la ficha: mejora el LCP). */
  preload?: boolean;
  className?: string;
  /**
   * Pinta la zona marcada de la foto (p. ej. la cubierta) con el color elegido.
   * La máscara es un PNG del mismo tamaño que la foto; con `multiply` se
   * conservan sombras y textura. Pensado para bases claras (blanco o gris).
   */
  tint?: { color: string; maskSrc: string } | null;
}

/**
 * Foto de producto en marco cuadrado. Vive en shared porque la usan el catálogo
 * y el carrito (un componente de cliente: no debe cargar el contenedor de catalog). Las fotos del cliente tienen fondo blanco y
 * proporciones distintas: se muestran completas (object-contain), sin recortar.
 */
export function ProductPhoto({
  image,
  sizes,
  preload = false,
  className = "",
  tint = null,
}: ProductPhotoProps) {
  return (
    <div className={`relative aspect-square overflow-hidden bg-surface ${className}`}>
      {image ? (
        <Image
          src={image.src}
          alt={image.alt}
          fill
          sizes={sizes}
          preload={preload}
          className="object-contain"
        />
      ) : null}
      {image && tint ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 mix-blend-multiply motion-safe:transition-colors motion-safe:duration-300"
          style={{
            backgroundColor: tint.color,
            maskImage: `url(${JSON.stringify(tint.maskSrc)})`,
            WebkitMaskImage: `url(${JSON.stringify(tint.maskSrc)})`,
            maskSize: "contain",
            WebkitMaskSize: "contain",
            maskPosition: "center",
            WebkitMaskPosition: "center",
            maskRepeat: "no-repeat",
            WebkitMaskRepeat: "no-repeat",
          }}
        />
      ) : null}
      {image ? null : (
        <div className="flex size-full flex-col items-center justify-center gap-2 bg-cream text-sm font-bold text-text-secondary">
          <Tito className="w-1/3" />
          Foto pronto
        </div>
      )}
    </div>
  );
}
