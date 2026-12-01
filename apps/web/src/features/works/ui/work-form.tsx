"use client";

import Link from "next/link";
import { useActionState } from "react";

import { FormErrorSummary } from "@/shared/ui/admin/notice";
import { AdminMuted } from "@/shared/ui/admin/panel";
import { Button, buttonClasses } from "@/shared/ui/button";
import { Checkbox, TextareaField, TextField } from "@/shared/ui/form";

import {
  COMMUNE_MAX,
  DESCRIPTION_MAX,
  ORDER_MAX,
  ORDER_MIN,
  TITLE_MAX,
  type Work,
} from "../domain/work";
import { saveWorkAction, type WorkFormState } from "./work-actions";

const fieldId = (name: string) => `campo-${name}`;

/** Crear o editar los datos de un trabajo (las fotos van aparte, en su ficha). */
export function WorkForm({ editing, nextOrder }: { editing: Work | null; nextOrder: number }) {
  const [state, action, pending] = useActionState<WorkFormState, FormData>(saveWorkAction, {
    values: {
      title: editing?.title ?? "",
      description: editing?.description ?? "",
      commune: editing?.commune ?? "",
      order: String(editing?.order ?? nextOrder),
      active: editing?.active ?? true,
    },
    errors: {},
  });
  const summary = Object.entries(state.errors).map(([name, message = ""]) => ({
    fieldId: name === "form" ? undefined : fieldId(name),
    message,
  }));

  return (
    <form action={action} noValidate aria-busy={pending} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={editing?.id ?? ""} />
      <FormErrorSummary errors={summary} />
      <div id={fieldId("title")} className="scroll-mt-24">
        <TextField
          label="Título"
          name="title"
          defaultValue={state.values.title}
          maxLength={TITLE_MAX}
          error={state.errors.title}
          hint={`Hasta ${TITLE_MAX} caracteres. Ej.: «Sala cuna Los Pinos».`}
          required
        />
      </div>
      <div id={fieldId("description")} className="scroll-mt-24">
        <TextareaField
          label="Descripción (opcional)"
          name="description"
          rows={3}
          defaultValue={state.values.description}
          maxLength={DESCRIPTION_MAX}
          error={state.errors.description}
          hint={`Hasta ${DESCRIPTION_MAX} caracteres. Se muestra en la galería.`}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
        <div id={fieldId("commune")} className="scroll-mt-24">
          <TextField
            label="Comuna (opcional)"
            name="commune"
            defaultValue={state.values.commune}
            maxLength={COMMUNE_MAX}
            error={state.errors.commune}
            hint={`Hasta ${COMMUNE_MAX} caracteres.`}
            autoComplete="off"
          />
        </div>
        <div id={fieldId("order")} className="scroll-mt-24">
          <TextField
            label="Orden"
            name="order"
            inputMode="numeric"
            defaultValue={state.values.order}
            error={state.errors.order}
            hint={`De ${ORDER_MIN} a ${ORDER_MAX}; 1 aparece primero.`}
            required
          />
        </div>
      </div>
      <Checkbox name="active" value="1" label="Activo" defaultChecked={state.values.active} />
      <AdminMuted>
        La tienda muestra los trabajos activos que tienen al menos una foto, en el orden indicado.
      </AdminMuted>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : editing ? "Guardar cambios" : "Crear y agregar fotos"}
        </Button>
        <Link href="/admin/trabajos" className={buttonClasses({ variant: "outline" })}>
          {editing ? "Volver a la lista" : "Cancelar"}
        </Link>
      </div>
    </form>
  );
}
