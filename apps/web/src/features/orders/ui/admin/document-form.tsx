"use client";

import { useActionState, useId } from "react";

import { FormErrorSummary } from "@/shared/ui/admin/notice";
import { Button } from "@/shared/ui/button";

import { uploadDocumentAction, type DocumentFormState } from "../admin-order-actions";

/**
 * Sube el PDF de la boleta o factura: la tienda lo guarda y se lo envía al
 * comprador como adjunto. `replace`: ya hay un PDF y este lo reemplaza.
 */
export function DocumentForm({
  orderRef,
  document,
  recipient,
  replace,
}: {
  orderRef: string;
  document: "boleta" | "factura";
  recipient: string;
  replace: boolean;
}) {
  const inputId = useId();
  const hintId = useId();
  const [state, action, pending] = useActionState<DocumentFormState, FormData>(
    uploadDocumentAction,
    { errors: {} },
  );
  const summary = Object.values(state.errors)
    .filter((message): message is string => Boolean(message))
    .map((message) => ({ message }));

  return (
    <form action={action} noValidate aria-busy={pending} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={orderRef} />
      <FormErrorSummary title="No pudimos subir el PDF" errors={summary} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="text-sm font-extrabold">
          {replace ? `PDF corregido de la ${document}` : `PDF de la ${document}`}
        </label>
        <input
          id={inputId}
          type="file"
          name="file"
          accept="application/pdf,.pdf"
          required
          aria-describedby={hintId}
          aria-invalid={state.errors.file ? true : undefined}
          className="w-full cursor-pointer rounded-xl border-2 border-chip-border bg-surface p-2 text-sm file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-brand-navy file:px-4 file:py-2 file:font-extrabold file:text-white"
        />
        <p id={hintId} className="text-[13px] text-text-secondary">
          PDF de hasta 2 MB. Se envía como adjunto a{" "}
          <span className="font-bold break-all">{recipient}</span>.
        </p>
      </div>
      <Button
        type="submit"
        variant={replace ? "outline" : "primary"}
        disabled={pending}
        className="self-start"
      >
        {pending ? "Enviando…" : replace ? "Reemplazar y enviar" : "Subir y enviar al comprador"}
      </Button>
    </form>
  );
}
