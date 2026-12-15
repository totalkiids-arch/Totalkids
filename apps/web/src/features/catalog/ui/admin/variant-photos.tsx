"use client";

import Image from "next/image";
import { useId, useRef, useState, useTransition } from "react";

import { Button } from "@/shared/ui/button";

import { IMAGE_TYPES, validateImageFile, type AdminImage } from "../../domain/admin-product";
import { uploadVariantImageAction } from "./admin-catalog-actions";

/** Las fotos subidas (servidas por la API vía /uploads) y las externas no pasan por el optimizador. */
const unoptimized = (src: string) => src.startsWith("/uploads/") || /^https?:\/\//.test(src);

/**
 * Fotos de una variante (p. ej. la mesa en rojo), dentro de su tarjeta. Cada
 * foto se sube al momento y queda asociada a la variante: en la tienda, al
 * elegir ese color se muestra su foto. No guarda el resto del formulario.
 *
 * Una variante nueva aún no existe en la API: primero se guarda el producto.
 */
export function VariantPhotos({
  productId,
  variantId,
  label,
  productName,
  images,
  saved,
}: {
  productId: string;
  variantId: string;
  /** Opción de la variante ("Rojo") o su SKU. */
  label: string;
  productName: string;
  /** Fotos ya asociadas a esta variante. */
  images: readonly AdminImage[];
  /** false = variante nueva o producto sin guardar. */
  saved: boolean;
}) {
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploaded, setUploaded] = useState<AdminImage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const all = [...images, ...uploaded.filter((u) => !images.some((i) => i.id === u.id))];

  if (!saved || !productId) {
    return (
      <p className="rounded-lg bg-soft-yellow px-3 py-2 text-[13px] text-text-secondary">
        Guarda el producto para subir fotos de esta variante.
      </p>
    );
  }

  function upload() {
    const file = fileRef.current?.files?.[0];
    setError(null);
    if (!file) {
      setError("Elige una foto JPG, PNG o WebP.");
      return;
    }
    const invalid = validateImageFile(file);
    if (invalid) {
      setError(invalid);
      return;
    }
    const form = new FormData();
    form.set("productId", productId);
    form.set("variantId", variantId);
    form.set("file", file);
    form.set("alt", [productName.trim(), label.trim()].filter(Boolean).join(" — "));
    startTransition(async () => {
      const result = await uploadVariantImageAction(form);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setUploaded((list) => [...list, result.image]);
      if (fileRef.current) fileRef.current.value = "";
    });
  }

  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3">
      <span className="text-sm font-extrabold">Fotos de esta variante</span>
      {all.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label={`Fotos de ${label}`}>
          {all.map((image) => (
            <li key={image.id}>
              <Image
                src={image.src}
                width={72}
                height={72}
                alt={image.alt}
                unoptimized={unoptimized(image.src)}
                className="size-18 rounded-lg border border-border bg-background object-cover"
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13px] text-text-secondary">
          Sin fotos propias: la tienda muestra las fotos generales.
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label htmlFor={inputId} className="sr-only">
          Foto de la variante {label}
        </label>
        <input
          ref={fileRef}
          id={inputId}
          type="file"
          accept={IMAGE_TYPES.join(",")}
          // Sin name: la foto no viaja con «Guardar producto», se sube con su botón.
          aria-describedby={error ? `${inputId}-error` : undefined}
          aria-invalid={error ? true : undefined}
          className="min-w-0 flex-1 cursor-pointer rounded-xl border-2 border-chip-border bg-surface p-1.5 text-sm file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-brand-navy file:px-3 file:py-1.5 file:font-extrabold file:text-white"
        />
        <Button
          type="button"
          variant="outline"
          onClick={upload}
          disabled={pending}
          className="min-h-11 shrink-0 px-4 text-sm"
        >
          {pending ? "Subiendo…" : "Subir foto"}
        </Button>
      </div>
      {error ? (
        <p id={`${inputId}-error`} role="alert" className="text-sm font-bold text-brand-red">
          {error}
        </p>
      ) : (
        <p className="text-[13px] text-text-secondary">
          JPG, PNG o WebP de hasta 2 MB. Se sube al momento, sin guardar el resto.
        </p>
      )}
    </div>
  );
}
