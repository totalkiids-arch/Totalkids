import type { DetectedImage } from "./image-bytes.js";
import type { DetectedVideo } from "./video-bytes.js";

/** Archivo validado por sus bytes: foto (catálogo y trabajos) o video (solo trabajos). */
export type DetectedMedia = DetectedImage | DetectedVideo;

/**
 * Puerto de almacenamiento de las imágenes del catálogo (LN-12). La API valida
 * el archivo y genera el nombre; el adaptador solo guarda bytes y entrega la URL
 * pública que queda en product_images.url.
 *
 * - `LocalDiskImageStorage` (local-disk.ts): carpeta IMAGES_DIR. En desarrollo la
 *   sirve la API en /uploads; en un VPS, el proxy (Caddy/Nginx).
 * - Un adaptador externo (S3, R2, Cloudinary…) implementaría esta misma
 *   interfaz si el hosting final no tiene disco persistente (ver README).
 */
export interface ImageStorage {
  /**
   * Guarda la imagen con un nombre generado por el servidor, dentro de la
   * carpeta indicada (por defecto "products"; los trabajos realizados usan "works").
   */
  save(
    image: { bytes: Uint8Array; detected: DetectedMedia },
    folder?: ImageFolder,
  ): Promise<StoredImage>;
  /** Borra la imagen; no falla si ya no existe. */
  delete(key: string): Promise<void>;
  /**
   * Clave interna a partir de la URL guardada, o null si la URL no es de este
   * almacenamiento (p. ej. fotos importadas con URL externa): esas no se borran.
   */
  keyFromUrl(url: string): string | null;
}

/** Carpetas del almacenamiento: fotos del catálogo, de los trabajos realizados, de la portada y logos de clientes. */
export type ImageFolder = "products" | "works" | "home" | "clients";

export interface StoredImage {
  /** Identificador dentro del almacenamiento ("products/<uuid>.webp", "works/<uuid>.jpg"). */
  key: string;
  /** URL pública completa para product_images.url. */
  url: string;
}
