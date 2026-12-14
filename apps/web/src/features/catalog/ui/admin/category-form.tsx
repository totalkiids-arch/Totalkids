"use client";

import Link from "next/link";
import { useActionState } from "react";

import { CATEGORY_COLORS, CATEGORY_TONE_CLASS, type CategoryColor } from "@/shared/config/routes";
import { FormErrorSummary } from "@/shared/ui/admin/notice";
import { AdminMuted } from "@/shared/ui/admin/panel";
import { Button, buttonClasses } from "@/shared/ui/button";
import { Checkbox, TextField } from "@/shared/ui/form";

import { CATEGORY_NAME_MAX } from "../../domain/admin-product";
import { fieldId } from "../../domain/admin-product-form";
import { saveCategoryAction, type CategoryFormState } from "./admin-catalog-actions";

const SWATCH =
  "flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 border-transparent p-1 pr-3 has-checked:border-brand-blue has-checked:bg-soft-blue has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-blue has-disabled:cursor-not-allowed has-disabled:opacity-45";

/**
 * Colores de la píldora: los que ya usa otra categoría activa se ven, pero no
 * se pueden elegir. «Automático» deja que la tienda asigne uno libre.
 */
function ColorPicker({
  value,
  taken,
  error,
}: {
  value: CategoryColor | null;
  taken: Partial<Record<CategoryColor, string>>;
  error?: string;
}) {
  return (
    <fieldset
      id={fieldId("color")}
      aria-describedby={error ? "color-error" : "color-hint"}
      className="flex scroll-mt-24 flex-col gap-2"
    >
      <legend className="mb-1 text-sm font-extrabold text-text-primary">Color en la tienda</legend>
      <p id="color-hint" className="text-sm text-text-secondary">
        Es el color de su botón en el encabezado. Los que ya usa otra categoría aparecen
        desactivados, para que no se repitan.
      </p>
      <div className="flex flex-wrap gap-2">
        <label className={SWATCH}>
          <input
            type="radio"
            name="color"
            value=""
            defaultChecked={value === null}
            className="sr-only"
          />
          <span
            aria-hidden
            className="size-8 rounded-full border-2 border-dashed border-text-secondary"
          />
          <span className="text-sm font-bold">Automático</span>
        </label>
        {CATEGORY_COLORS.map((color) => {
          const owner = color.id === value ? undefined : taken[color.id];
          return (
            <label
              key={color.id}
              className={SWATCH}
              title={owner ? `Lo usa «${owner}»` : undefined}
            >
              <input
                type="radio"
                name="color"
                value={color.id}
                defaultChecked={color.id === value}
                disabled={owner !== undefined}
                className="sr-only"
              />
              <span
                aria-hidden
                className={`size-8 rounded-full ${CATEGORY_TONE_CLASS[color.id]}`}
              />
              <span className="text-sm font-bold">
                {color.label}
                {owner ? <span className="sr-only">, lo usa «{owner}»</span> : null}
              </span>
            </label>
          );
        })}
      </div>
      {error ? (
        <p id="color-error" className="text-sm font-bold text-brand-red-deep">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

/** Crear o editar una categoría. Al editar, el slug (enlace) no cambia. */
export function CategoryForm({
  editing,
  takenColors,
}: {
  editing: {
    id: string;
    slug: string;
    name: string;
    active: boolean;
    color: CategoryColor | null;
  } | null;
  /** Color → nombre de la otra categoría activa que lo usa. */
  takenColors: Partial<Record<CategoryColor, string>>;
}) {
  const [state, action, pending] = useActionState<CategoryFormState, FormData>(saveCategoryAction, {
    values: {
      name: editing?.name ?? "",
      active: editing?.active ?? true,
      color: editing?.color ?? null,
    },
    errors: {},
  });
  const summary = Object.entries(state.errors).map(([path, message]) => ({
    fieldId: path === "form" ? undefined : fieldId(path),
    message,
  }));

  return (
    <form action={action} noValidate aria-busy={pending} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={editing?.id ?? ""} />
      <FormErrorSummary errors={summary} />
      <div id={fieldId("name")} className="max-w-xl scroll-mt-24">
        <TextField
          label="Nombre"
          name="name"
          defaultValue={state.values.name}
          maxLength={CATEGORY_NAME_MAX}
          error={state.errors.name}
          hint={
            editing
              ? `Enlace: /catalogo/${editing.slug} (no cambia al renombrar, para no romper enlaces).`
              : "El enlace se arma con el nombre (p. ej. «Línea JUNJI» → linea-junji). Nombre y enlace deben ser únicos."
          }
        />
      </div>
      <ColorPicker value={state.values.color} taken={takenColors} error={state.errors.color} />
      <Checkbox name="active" value="1" label="Activa" defaultChecked={state.values.active} />
      <AdminMuted>
        Una categoría inactiva deja de mostrarse en la tienda; sus productos no se borran.
      </AdminMuted>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : editing ? "Guardar cambios" : "Crear categoría"}
        </Button>
        {editing ? (
          <Link href="/admin/categorias" className={buttonClasses({ variant: "outline" })}>
            Cancelar edición
          </Link>
        ) : null}
      </div>
    </form>
  );
}
