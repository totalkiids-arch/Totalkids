import Image from "next/image";

import { Tito } from "@/shared/ui/brand/tito";
import { TintOverlay } from "@/shared/ui/tint-overlay";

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
   * La máscara es un PNG con la proporción de la foto. El recoloreado conserva
   * luces y sombras y se calcula en el navegador después de cargar la foto (ver
   * TintOverlay); null o sin indicar, la foto se ve tal cual y no se calcula
   * nada (así en el carrito, el buscador y las tarjetas).
   */
  tint?: { color: string; maskSrc: string } | null;
  /** Con `tint`: avisa si el color quedó pintado (true) o no se pudo (false). */
  onTinted?: (painted: boolean) => void;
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
  onTinted,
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
        <TintOverlay
          src={image.src}
          maskSrc={tint.maskSrc}
          color={tint.color}
          onPainted={onTinted}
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
