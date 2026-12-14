"use client";

import { useActionState, useId } from "react";

import { FormErrorSummary } from "@/shared/ui/admin/notice";
import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/form";

import { SLIDE_LIMITS } from "../../domain/home-slide";
import { saveSlideImageAction, type SlideImageState } from "./home-actions";

/** Sube o reemplaza la foto de la diapositiva (JPG, PNG o WebP de hasta 2 MB). */
export function SlideImageForm({ slideId, currentAlt }: { slideId: string; currentAlt: string }) {
  const inputId = useId();
  const [state, action, pending] = useActionState<SlideImageState, FormData>(saveSlideImageAction, {
    errors: {},
    alt: currentAlt,
  });
  const summary = Object.entries(state.errors).map(([, message]) => ({ message }));

  return (
    <form action={action} noValidate aria-busy={pending} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={slideId} />
      <FormErrorSummary title="No pudimos guardar la foto" errors={summary} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="text-sm font-extrabold">
          {currentAlt ? "Reemplazar foto" : "Subir foto"}
        </label>
        <input
          id={inputId}
          type="file"
          name="file"
          accept="image/jpeg,image/png,image/webp"
          aria-invalid={state.errors.file ? true : undefined}
          className="w-full cursor-pointer rounded-xl border-2 border-chip-border bg-surface p-2 text-sm file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-brand-navy file:px-4 file:py-2 file:font-extrabold file:text-white"
        />
        <p className="text-[13px] text-text-secondary">
          JPG, PNG o WebP de hasta 2 MB, idealmente horizontal (por ejemplo 1200 × 900). Con foto,
          la diapositiva la muestra en vez del animalito.
        </p>
      </div>
      <TextField
        label="Descripción de la foto"
        name="alt"
        defaultValue={state.alt}
        maxLength={SLIDE_LIMITS.alt}
        error={state.errors.alt}
        hint="Obligatoria: describe la foto para quien no puede verla."
      />
      <div>
        <Button type="submit" variant="outline" disabled={pending}>
          Guardar foto
        </Button>
      </div>
    </form>
  );
}
