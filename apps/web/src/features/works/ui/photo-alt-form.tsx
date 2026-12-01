"use client";

import { useActionState } from "react";

import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/form";

import { PHOTO_ALT_MAX } from "../domain/work";
import { updateWorkPhotoAltAction, type PhotoAltState } from "./work-actions";

/** Texto alternativo de una foto ya subida (se guarda por separado). */
export function PhotoAltForm({
  workId,
  photoId,
  alt,
  position,
}: {
  workId: string;
  photoId: string;
  alt: string;
  position: number;
}) {
  const [state, action, pending] = useActionState<PhotoAltState, FormData>(
    updateWorkPhotoAltAction,
    { alt, error: null, saved: false },
  );
  return (
    <form action={action} noValidate aria-busy={pending} className="flex flex-col gap-2">
      <input type="hidden" name="workId" value={workId} />
      <input type="hidden" name="photoId" value={photoId} />
      <TextField
        label={`Descripción de la foto ${String(position)}`}
        name="alt"
        defaultValue={state.alt}
        maxLength={PHOTO_ALT_MAX}
        error={state.error ?? undefined}
        required
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? "Guardando…" : "Guardar descripción"}
        </Button>
        <span aria-live="polite" className="text-sm font-bold text-brand-green">
          {state.saved && !pending ? "Descripción guardada." : ""}
        </span>
      </div>
    </form>
  );
}
