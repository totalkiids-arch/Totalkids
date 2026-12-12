import type { FieldErrors, StoreWork, Work, WorkInput, WorkPhoto } from "../domain/work";

export type WorkResult<T> = { ok: true; value: T } | { ok: false; errors: FieldErrors };

/**
 * Puerto: trabajos realizados del panel. Lo implementa la API (/admin/works,
 * solo Administrador), que valida, registra cada cambio en el historial (área
 * «contenido») y guarda las fotos. Un trabajo se elimina de verdad, con sus
 * fotos y archivos; para ocultarlo sin perderlo se desactiva.
 */
export interface WorkAdmin {
  /** Por orden de aparición y luego por título (orden de la API). */
  list(): Promise<Work[]>;
  /** null si no existe. */
  get(id: string): Promise<Work | null>;
  /** id null crea un trabajo nuevo (sin fotos). */
  save(id: string | null, input: WorkInput): Promise<WorkResult<Work>>;
  /** null si el trabajo ya no existe. */
  setActive(id: string, active: boolean): Promise<Work | null>;
  /** Sube o baja un lugar en el carrusel del inicio. false si no se pudo (ya no existe o está en el borde). */
  move(id: string, direction: "up" | "down"): Promise<boolean>;
  /** false si ya no existía. */
  remove(id: string): Promise<boolean>;

  /** Una foto (hasta 2 MB) o un video (hasta 50 MB) por llamada. Errores por campo: file, alt o form. */
  addPhoto(workId: string, photo: { file: File; alt: string }): Promise<WorkResult<WorkPhoto>>;
  updatePhotoAlt(workId: string, photoId: string, alt: string): Promise<WorkResult<WorkPhoto>>;
  movePhoto(workId: string, photoId: string, direction: "up" | "down"): Promise<boolean>;
  /** false si ya no existía. */
  removePhoto(workId: string, photoId: string): Promise<boolean>;
}

/**
 * Puerto: trabajos publicados en el carrusel del inicio (GET /works, sin sesión). Si la API
 * no responde devuelve una lista vacía: el inicio nunca se cae por esto.
 */
export interface PublishedWorks {
  /** Como máximo `limit` trabajos, en el orden de la API. */
  list(limit: number): Promise<StoreWork[]>;
}
