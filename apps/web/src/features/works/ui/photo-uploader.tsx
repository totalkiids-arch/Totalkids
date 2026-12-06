"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { InfoNote } from "@/shared/ui/admin/notice";
import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/form";

import {
  isVideoFile,
  MEDIA_ACCEPT,
  PHOTO_ALT_MAX,
  PUBLISH_NOTICE,
  validatePhotoAlt,
  validatePhotoFile,
} from "../domain/work";
import {
  uploadWorkPhotoAction,
  uploadWorkPhotosFormAction,
  type PhotoUploadResult,
} from "./work-actions";

interface Pending {
  key: string;
  file: File;
  preview: string;
  alt: string;
  fileError: string | null;
  altError: string | null;
  status: "ready" | "uploading" | "error";
}

/**
 * Envía un video a la ruta de subida (las Server Actions admiten hasta 3 MB) e
 * informa el porcentaje enviado. Responde como uploadWorkPhotoAction.
 */
function uploadVideo(
  workId: string,
  form: FormData,
  onProgress: (percent: number) => void,
): Promise<PhotoUploadResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/panel/trabajos/${encodeURIComponent(workId)}/medios`);
    xhr.responseType = "json";
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      const body = xhr.response as PhotoUploadResult | null;
      if (body && typeof body === "object" && "ok" in body) resolve(body);
      else reject(new Error(`HTTP ${String(xhr.status)}`));
    };
    xhr.onerror = () => reject(new Error("Sin conexión"));
    xhr.send(form);
  });
}

/**
 * Subida de varias fotos y videos con su texto alternativo. Con JavaScript,
 * cada archivo se envía por separado y se ve el avance: las fotos (hasta 2 MB)
 * por una Server Action, los videos (hasta 50 MB) por la ruta de subida. Sin
 * JavaScript, el formulario envía las fotos juntas con un solo texto
 * alternativo (conviene subir de a una); los videos necesitan JavaScript.
 */
export function PhotoUploader({ workId, left }: { workId: string; left: number }) {
  const router = useRouter();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  // Libera las vistas previas al salir.
  const previews = useRef<string[]>([]);
  useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), []);

  if (left === 0) {
    return (
      <p className="font-bold text-text-secondary">
        Este trabajo ya tiene 8 fotos o videos, el máximo. Elimina uno para subir otro.
      </p>
    );
  }

  function choose(files: FileList | null) {
    setFormError(null);
    setMessage("");
    const list = [...(files ?? [])];
    if (list.length > left) {
      setFormError(
        `Puedes agregar ${left} archivo${left === 1 ? "" : "s"} más (máximo 8 fotos o videos por trabajo). Elige menos.`,
      );
      if (inputRef.current) inputRef.current.value = "";
      setPending([]);
      return;
    }
    const next = list.map((file, index) => {
      const preview = URL.createObjectURL(file);
      previews.current.push(preview);
      return {
        key: `${String(index)}-${file.name}-${String(file.size)}`,
        file,
        preview,
        alt: "",
        fileError: validatePhotoFile(file),
        altError: null,
        status: "ready" as const,
      };
    });
    setPending(next);
  }

  const update = (key: string, patch: Partial<Pending>) =>
    setPending((list) => list.map((p) => (p.key === key ? { ...p, ...patch } : p)));

  async function submit(event: FormEvent<HTMLFormElement>) {
    // Sin selección hecha con JavaScript, el envío normal (sin JS) sigue su curso.
    if (pending.length === 0) return;
    event.preventDefault();
    setFormError(null);

    const checked = pending.map((p) => ({
      ...p,
      fileError: validatePhotoFile(p.file),
      altError: validatePhotoAlt(p.alt),
    }));
    setPending(checked);
    if (checked.some((p) => p.fileError || p.altError)) {
      setFormError("Revisa los archivos marcados: cada uno necesita una descripción.");
      return;
    }

    setBusy(true);
    const failed: Pending[] = [];
    let uploaded = 0;
    for (const [index, photo] of checked.entries()) {
      const video = isVideoFile(photo.file);
      const label = `Subiendo ${video ? "video" : "foto"} ${String(index + 1)} de ${String(checked.length)}`;
      setMessage(`${label}…`);
      update(photo.key, { status: "uploading" });
      const form = new FormData();
      form.set("workId", workId);
      form.set("file", photo.file, photo.file.name);
      form.set("alt", photo.alt);
      try {
        const result = video
          ? await uploadVideo(workId, form, (percent) =>
              setMessage(`${label}… ${String(percent)} %`),
            )
          : await uploadWorkPhotoAction(form);
        if (result.ok) {
          uploaded += 1;
          continue;
        }
        failed.push({
          ...photo,
          status: "error",
          fileError: result.errors.file ?? result.errors.form ?? null,
          altError: result.errors.alt ?? null,
        });
      } catch {
        failed.push({
          ...photo,
          status: "error",
          fileError: "No pudimos subir este archivo. Revisa tu conexión e intenta de nuevo.",
        });
      }
    }
    setBusy(false);
    setPending(failed);
    if (inputRef.current) inputRef.current.value = "";
    setMessage(
      failed.length === 0
        ? `${String(uploaded)} archivo${uploaded === 1 ? " subido" : "s subidos"}.`
        : `${String(uploaded)} de ${String(checked.length)} archivos subidos. Revisa los que quedaron abajo.`,
    );
    router.refresh();
  }

  return (
    <form
      action={uploadWorkPhotosFormAction}
      onSubmit={submit}
      noValidate
      aria-busy={busy}
      className="flex flex-col gap-4"
    >
      <input type="hidden" name="workId" value={workId} />
      <InfoNote>
        <strong>Importante:</strong> {PUBLISH_NOTICE}
      </InfoNote>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="text-sm font-extrabold">
          Agregar fotos o videos
        </label>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          name="file"
          multiple
          accept={MEDIA_ACCEPT}
          disabled={busy}
          aria-describedby={`${inputId}-ayuda${formError ? ` ${inputId}-error` : ""}`}
          aria-invalid={formError ? true : undefined}
          onChange={(event) => choose(event.target.files)}
          className="w-full cursor-pointer rounded-xl border-2 border-chip-border bg-surface p-2 text-sm file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-brand-navy file:px-4 file:py-2 file:font-extrabold file:text-white"
        />
        {formError ? (
          <p id={`${inputId}-error`} role="alert" className="text-sm font-bold text-brand-red">
            {formError}
          </p>
        ) : null}
        <p id={`${inputId}-ayuda`} className="text-[13px] text-text-secondary">
          Fotos JPG, PNG o WebP de hasta 2 MB y videos MP4, MOV o WebM de hasta 50 MB (unos 30
          segundos). Puedes agregar {left} más (máximo 8 por trabajo).
        </p>
      </div>

      {pending.length > 0 ? (
        <ul className="flex flex-col gap-4">
          {pending.map((photo, index) => (
            <li
              key={photo.key}
              className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-[8rem_1fr]"
            >
              {isVideoFile(photo.file) ? (
                <video
                  src={photo.preview}
                  muted
                  playsInline
                  controls
                  preload="metadata"
                  aria-label="Vista previa del video"
                  className="aspect-[4/3] w-full rounded-md bg-brand-navy object-cover sm:w-32"
                />
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:), no optimizable */
                <img
                  src={photo.preview}
                  alt=""
                  className="aspect-[4/3] w-full rounded-md object-cover sm:w-32"
                />
              )}
              <div className="flex min-w-0 flex-col gap-2">
                <p className="truncate text-sm font-bold">
                  {photo.file.name}
                  {photo.status === "uploading" ? " · subiendo…" : ""}
                </p>
                {photo.fileError ? (
                  <p className="text-sm font-bold text-brand-red">{photo.fileError}</p>
                ) : null}
                <TextField
                  label={`Descripción ${isVideoFile(photo.file) ? "del video" : "de la foto"} ${String(index + 1)}`}
                  name="alt"
                  value={photo.alt}
                  onChange={(event) =>
                    update(photo.key, { alt: event.target.value, altError: null })
                  }
                  maxLength={PHOTO_ALT_MAX}
                  error={photo.altError ?? undefined}
                  hint="Describe lo que se ve para quien no puede verlo. Ej.: «Sala con cunas de madera y alfombra»."
                  disabled={busy}
                  required
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        // Sin JavaScript (o antes de elegir): un texto alternativo para la foto enviada.
        <TextField
          label="Descripción de la foto"
          name="alt"
          maxLength={PHOTO_ALT_MAX}
          hint="Obligatoria: describe lo que se ve para quien no puede ver la foto."
        />
      )}

      <p aria-live="polite" className="text-sm font-bold">
        {message}
      </p>
      <div>
        <Button type="submit" disabled={busy}>
          {busy ? "Subiendo…" : "Subir"}
        </Button>
      </div>
    </form>
  );
}
