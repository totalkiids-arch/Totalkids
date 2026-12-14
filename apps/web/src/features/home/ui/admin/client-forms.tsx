"use client";

import { useActionState, useId } from "react";

import { FormErrorSummary } from "@/shared/ui/admin/notice";
import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/form";

import { CLIENT_NAME_MAX, CLIENT_ORDER_MAX, type ClientLogo } from "../../domain/client-logo";
import { addClientAction, saveClientAction, type ClientFormState } from "./home-actions";

const FILE_CLASS =
  "w-full cursor-pointer rounded-xl border-2 border-chip-border bg-surface p-2 text-sm file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-brand-navy file:px-4 file:py-2 file:font-extrabold file:text-white";

function LogoFileField({
  label,
  error,
  hint,
}: {
  label: string;
  error: string | undefined;
  hint: string;
}) {
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-extrabold">
        {label}
      </label>
      <input
        id={inputId}
        type="file"
        name="file"
        accept="image/jpeg,image/png,image/webp"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${hintId} ${errorId}` : hintId}
        className={FILE_CLASS}
      />
      <p id={hintId} className="text-[13px] text-text-secondary">
        {hint}
      </p>
      {error ? (
        <p id={errorId} className="text-sm font-bold text-brand-red-deep">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const summaryOf = (errors: ClientFormState["errors"]) =>
  Object.values(errors).map((message) => ({ message }));

/** Alta de un cliente: nombre de la institución y su logo. */
export function AddClientForm() {
  const [state, action, pending] = useActionState<ClientFormState, FormData>(addClientAction, {
    name: "",
    order: "",
    errors: {},
    saved: false,
  });
  return (
    <form action={action} noValidate aria-busy={pending} className="flex flex-col gap-4">
      <FormErrorSummary title="No pudimos agregar el cliente" errors={summaryOf(state.errors)} />
      <TextField
        label="Nombre de la institución"
        name="name"
        defaultValue={state.name}
        maxLength={CLIENT_NAME_MAX}
        error={state.errors.name}
        hint="Por ejemplo «Municipalidad de Pucón». Es también la descripción del logo."
      />
      <LogoFileField
        label="Logo"
        error={state.errors.file}
        hint="JPG, PNG o WebP de hasta 2 MB. Mejor con fondo blanco o transparente."
      />
      <div>
        <Button type="submit" disabled={pending}>
          Agregar cliente
        </Button>
      </div>
    </form>
  );
}

/** Edición de un cliente: nombre, orden y, opcionalmente, un logo nuevo. */
export function ClientEditForm({ client }: { client: ClientLogo }) {
  const [state, action, pending] = useActionState<ClientFormState, FormData>(saveClientAction, {
    name: client.name,
    order: String(client.sortOrder),
    errors: {},
    saved: false,
  });
  return (
    <form action={action} noValidate aria-busy={pending} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={client.id} />
      <FormErrorSummary title="No pudimos guardar el cliente" errors={summaryOf(state.errors)} />
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_7rem]">
        <TextField
          label="Nombre"
          name="name"
          defaultValue={state.name}
          maxLength={CLIENT_NAME_MAX}
          error={state.errors.name}
        />
        <TextField
          label="Orden"
          name="order"
          type="number"
          inputMode="numeric"
          min={1}
          max={CLIENT_ORDER_MAX}
          defaultValue={state.order}
          error={state.errors.order}
        />
      </div>
      <LogoFileField
        label="Reemplazar logo (opcional)"
        error={state.errors.file}
        hint="Déjalo vacío para mantener el logo actual."
      />
      <div>
        <Button type="submit" variant="outline" disabled={pending}>
          Guardar cliente
        </Button>
      </div>
    </form>
  );
}
