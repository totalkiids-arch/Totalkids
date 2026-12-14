/**
 * Trabajos realizados: fotos de salas, jardines y dormitorios que el taller ya
 * entregó. El Administrador los publica desde el panel y la tienda muestra los
 * primeros como diapositivas del carrusel principal del inicio. Dominio puro.
 *
 * Mismas reglas y textos que la API (apps/api/src/services/works/): título
 * obligatorio, descripción y comuna opcionales, orden de 1 a 99 y de 0 a 8
 * fotos o videos con texto alternativo. La tienda solo muestra los activos con
 * al menos una foto o video (lo calcula la API: `visible`).
 */

export const TITLE_MAX = 80;
export const DESCRIPTION_MAX = 300;
export const COMMUNE_MAX = 60;
export const ORDER_MIN = 1;
export const ORDER_MAX = 99;
export const PHOTOS_MAX = 8;
export const PHOTO_ALT_MAX = 160;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
/** Videos: MP4 y MOV (celulares) o WebM, hasta 50 MB (unos 30 s en 1080p). */
export const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"] as const;
export const VIDEO_MAX_BYTES = 50 * 1024 * 1024;
/** Lo que acepta el campo de archivo del panel. */
export const MEDIA_ACCEPT = [...PHOTO_TYPES, ...VIDEO_TYPES].join(",");
/**
 * El inicio muestra como máximo los primeros 3 trabajos, cada uno como una
 * diapositiva al final del carrusel principal (RNF-06: no son el LCP).
 */
export const HOME_WORKS_LIMIT = 3;

/** «Quiénes somos» muestra más entregas, como prueba de trabajos reales. */
export const ABOUT_WORKS_LIMIT = 12;

/** Aviso visible al subir fotos (pedido del cliente). */
export const PUBLISH_NOTICE =
  "Antes de publicar, asegúrate de tener permiso para mostrar el lugar y de que no se vean caras de niños sin autorización de sus apoderados.";

/** Foto o video de un trabajo. */
export type WorkMediaKind = "image" | "video";

export interface WorkPhoto {
  id: string;
  /** Foto o video (un video no trae medidas). */
  kind: WorkMediaKind;
  /** "/uploads/…" (servida por Next) o una URL absoluta. */
  src: string;
  alt: string;
  width: number | null;
  height: number | null;
}

export interface Work {
  id: string;
  title: string;
  description: string | null;
  commune: string | null;
  /** Orden de aparición: 1 primero. Puede repetirse (se desempata por título). */
  order: number;
  active: boolean;
  /** Lo ve hoy la tienda: activo y con al menos una foto (lo calcula la API). */
  visible: boolean;
  photos: WorkPhoto[];
}

/** Trabajo publicado, tal como lo muestra el inicio (GET /works). */
export interface StoreWork {
  id: string;
  title: string;
  description: string | null;
  commune: string | null;
  photos: Omit<WorkPhoto, "id">[];
}

/**
 * Portada de la diapositiva y de la tarjeta: la primera foto; si el trabajo
 * solo tiene videos, el primero.
 */
export function workCover<T extends Pick<WorkPhoto, "kind">>(media: readonly T[]): T | undefined {
  return media.find((item) => item.kind === "image") ?? media[0];
}

/**
 * Textos del botón que abre la galería: `label` visible («Ver fotos», «Ver
 * video», «Ver fotos y videos») y `count` para lectores de pantalla
 * («3 fotos y 1 video»).
 */
export function workMediaLabels(media: readonly Pick<WorkPhoto, "kind">[]): {
  label: string;
  count: string;
} {
  const videos = media.filter((item) => item.kind === "video").length;
  const photos = media.length - videos;
  const part = (n: number, one: string, many: string) => `${String(n)} ${n === 1 ? one : many}`;
  if (videos === 0) return { label: "Ver fotos", count: part(photos, "foto", "fotos") };
  if (photos === 0) {
    return {
      label: videos === 1 ? "Ver video" : "Ver videos",
      count: part(videos, "video", "videos"),
    };
  }
  return {
    label: "Ver fotos y videos",
    count: `${part(photos, "foto", "fotos")} y ${part(videos, "video", "videos")}`,
  };
}

export type WorkStatus = "visible" | "no-photos" | "inactive";

export const WORK_STATUS_LABEL: Record<WorkStatus, string> = {
  visible: "Visible",
  "no-photos": "Sin fotos · no visible",
  inactive: "Inactivo",
};

export function workStatus(work: Pick<Work, "active" | "photos">): WorkStatus {
  if (!work.active) return "inactive";
  return work.photos.length > 0 ? "visible" : "no-photos";
}

export type WorkDraft = Pick<Work, "title" | "description" | "commune" | "order" | "active">;

/** Datos del formulario tal como llegan (texto), antes de validar. */
export interface WorkInput {
  title: string;
  description: string;
  commune: string;
  order: string;
  active: boolean;
}

export type FieldErrors = Partial<Record<string, string>>;

const squash = (text: string) => text.replace(/\s+/g, " ").trim();

export function validateWork(
  input: WorkInput,
): { ok: true; draft: WorkDraft } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const title = squash(input.title);
  const description = squash(input.description);
  const commune = squash(input.commune);
  const orderText = input.order.trim();
  const order = /^\d+$/.test(orderText) ? Number(orderText) : null;

  if (title === "") errors.title = "Escribe el título del trabajo.";
  else if (title.length > TITLE_MAX) errors.title = `Usa ${TITLE_MAX} caracteres o menos.`;
  if (description.length > DESCRIPTION_MAX) {
    errors.description = `Usa ${DESCRIPTION_MAX} caracteres o menos.`;
  }
  if (commune.length > COMMUNE_MAX) errors.commune = `Usa ${COMMUNE_MAX} caracteres o menos.`;
  if (order === null || order < ORDER_MIN || order > ORDER_MAX) {
    errors.order = `El orden debe ser un número entero entre ${ORDER_MIN} y ${ORDER_MAX}.`;
  }

  if (Object.keys(errors).length > 0 || order === null) return { ok: false, errors };
  return {
    ok: true,
    draft: {
      title,
      description: description === "" ? null : description,
      commune: commune === "" ? null : commune,
      order,
      active: input.active,
    },
  };
}

/** Revisa el archivo antes de subirlo (la API vuelve a revisar sus bytes). */
export const MEDIA_FORMAT_NOT_ALLOWED =
  "Formato no permitido: usa una foto JPG, PNG o WebP o un video MP4, MOV o WebM.";
export const PHOTO_TOO_LARGE = "La imagen pesa más de 2 MB. Usa una más liviana.";
export const VIDEO_TOO_LARGE = "El video pesa más de 50 MB. Usa uno más corto o más liviano.";

/** El archivo elegido es un video (por el tipo que informa el navegador). */
export function isVideoFile(file: { type: string }): boolean {
  return (VIDEO_TYPES as readonly string[]).includes(file.type);
}

/** Foto (JPG, PNG o WebP, hasta 2 MB) o video (MP4, MOV o WebM, hasta 50 MB). */
export function validatePhotoFile(file: { type: string; size: number }): string | null {
  const video = isVideoFile(file);
  if (!video && !(PHOTO_TYPES as readonly string[]).includes(file.type)) {
    return MEDIA_FORMAT_NOT_ALLOWED;
  }
  if (!Number.isFinite(file.size) || file.size <= 0) return "El archivo está vacío.";
  if (video && file.size > VIDEO_MAX_BYTES) return VIDEO_TOO_LARGE;
  if (!video && file.size > PHOTO_MAX_BYTES) return PHOTO_TOO_LARGE;
  return null;
}

/** El texto alternativo es obligatorio y describe la foto (RNF-09). */
export function validatePhotoAlt(alt: string): string | null {
  const value = alt.trim();
  if (value === "") return "Describe la foto para quien no puede verla.";
  if (value.length > PHOTO_ALT_MAX) {
    return `La descripción admite como máximo ${PHOTO_ALT_MAX} caracteres.`;
  }
  return null;
}

/** Cupo de fotos que queda en el trabajo. */
export const photosLeft = (work: Pick<Work, "photos">) =>
  Math.max(0, PHOTOS_MAX - work.photos.length);

/**
 * La lista con `id` movido un lugar hacia arriba o abajo, o null si no se
 * puede mover (no está, o ya está en el borde).
 */
export function moveItem(ids: readonly string[], id: string, direction: "up" | "down") {
  const from = ids.indexOf(id);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from === -1 || to < 0 || to >= ids.length) return null;
  const next = [...ids];
  [next[from], next[to]] = [next[to] as string, next[from] as string];
  return next;
}
