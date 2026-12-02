"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { InfoNote } from "@/shared/ui/admin/notice";
import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/form";

import {
  PHOTO_ALT_MAX,
  PHOTO_TYPES,
  PUBLISH_NOTICE,
  validatePhotoAlt,
  validatePhotoFile,
} from "../domain/work";
import { uploadWorkPhotoAction, uploadWorkPhotosFormAction } from "./work-actions";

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
 * Subida de varias fotos con su texto alternativo. Con JavaScript, cada foto
 * se envía por separado (una Server Action por archivo, como máximo 2 MB cada
 * una) y se ve el avance; sin JavaScript, el formulario envía todo junto con
 * un solo texto alternativo (conviene subir de a una).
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
        Este trabajo ya tiene 8 fotos, el máximo. Elimina una para subir otra.
      </p>
    );
  }

  function choose(files: FileList | null) {
    setFormError(null);
    setMessage("");
    const list = [...(files ?? [])];
    if (list.length > left) {
      setFormError(
        `Puedes agregar ${left} foto${left === 1 ? "" : "s"} más (máximo 8 por trabajo). Elige menos.`,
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
      setFormError("Revisa las fotos marcadas: cada una necesita una descripción.");
      return;
    }

    setBusy(true);
    const failed: Pending[] = [];
    let uploaded = 0;
    for (const [index, photo] of checked.entries()) {
      setMessage(`Subiendo foto ${String(index + 1)} de ${String(checked.length)}…`);
      update(photo.key, { status: "uploading" });
      const form = new FormData();
      form.set("workId", workId);
      form.set("file", photo.file, photo.file.name);
      form.set("alt", photo.alt);
      try {
        const result = await uploadWorkPhotoAction(form);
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
          fileError: "No pudimos subir esta foto. Revisa tu conexión e intenta de nuevo.",
        });
      }
    }
    setBusy(false);
    setPending(failed);
    if (inputRef.current) inputRef.current.value = "";
    setMessage(
      failed.length === 0
        ? `${String(uploaded)} foto${uploaded === 1 ? " subida" : "s subidas"}.`
        : `${String(uploaded)} de ${String(checked.length)} fotos subidas. Revisa las que quedaron abajo.`,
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
          Agregar fotos
        </label>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          name="file"
          multiple
          accept={PHOTO_TYPES.join(",")}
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
          JPG, PNG o WebP de hasta 2 MB cada una. Puedes agregar {left} más (máximo 8 por trabajo).
        </p>
      </div>

      {pending.length > 0 ? (
        <ul className="flex flex-col gap-4">
          {pending.map((photo, index) => (
            <li
              key={photo.key}
              className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-[8rem_1fr]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:), no optimizable */}
              <img
                src={photo.preview}
                alt=""
                className="aspect-[4/3] w-full rounded-md object-cover sm:w-32"
              />
              <div className="flex min-w-0 flex-col gap-2">
                <p className="truncate text-sm font-bold">
                  {photo.file.name}
                  {photo.status === "uploading" ? " · subiendo…" : ""}
                </p>
                {photo.fileError ? (
                  <p className="text-sm font-bold text-brand-red">{photo.fileError}</p>
                ) : null}
                <TextField
                  label={`Descripción de la foto ${String(index + 1)}`}
                  name="alt"
                  value={photo.alt}
                  onChange={(event) =>
                    update(photo.key, { alt: event.target.value, altError: null })
                  }
                  maxLength={PHOTO_ALT_MAX}
                  error={photo.altError ?? undefined}
                  hint="Describe lo que se ve para quien no puede ver la foto. Ej.: «Sala con cunas de madera y alfombra»."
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
          {busy ? "Subiendo…" : "Subir fotos"}
        </Button>
      </div>
    </form>
  );
}
