"use client";

import { useActionState } from "react";

import { FormErrorSummary, LiveNotice } from "@/shared/ui/admin/notice";
import { Button } from "@/shared/ui/button";
import { Checkbox, SelectField, TextareaField, TextField } from "@/shared/ui/form";

import {
  SLIDE_ILLUSTRATION_LABEL,
  SLIDE_ILLUSTRATIONS,
  SLIDE_LIMITS,
  SLIDE_TINT_LABEL,
  SLIDE_TINTS,
  type HomeSlide,
} from "../../domain/home-slide";
import type { ProductOption } from "../../application/ports";
import { saveSlideAction, type SlideFormState, type SlideFormValues } from "./home-actions";

const EMPTY: SlideFormValues = {
  productId: "",
  eyebrow: "",
  title: "",
  highlight: "",
  body: "",
  primaryLabel: "Ver catálogo",
  primaryHref: "/catalogo",
  secondaryLabel: "",
  secondaryHref: "",
  bubble: "",
  tint: "amarillo",
  illustration: "jirafa",
  order: "",
  active: true,
};

function valuesOf(slide: HomeSlide): SlideFormValues {
  return {
    productId: slide.product?.id ?? "",
    eyebrow: slide.eyebrow,
    title: slide.title ?? "",
    highlight: slide.highlight ?? "",
    body: slide.body ?? "",
    primaryLabel: slide.primaryLabel ?? "",
    primaryHref: slide.primaryHref ?? "",
    secondaryLabel: slide.secondaryLabel ?? "",
    secondaryHref: slide.secondaryHref ?? "",
    bubble: slide.bubble ?? "",
    tint: slide.tint,
    illustration: slide.illustration ?? "",
    order: String(slide.sortOrder),
    active: slide.active,
  };
}

/** Alta de una diapositiva de producto: propone «Nuevo» y deja los textos vacíos. */
function newProductValues(product: ProductOption, nextOrder: number): SlideFormValues {
  return {
    ...EMPTY,
    productId: product.id,
    eyebrow: "Nuevo",
    primaryLabel: "",
    primaryHref: "",
    order: String(nextOrder),
  };
}

const FROM_PRODUCT = "Vacío = se usa el del producto.";

/**
 * Textos, botones, color y orden de una diapositiva (o una nueva). La foto se
 * sube aparte; sin foto se muestra la del producto o el animalito elegido.
 * Con producto (`slide.product` o `product` en un alta), el texto destacado es
 * el precio y el botón lleva a la ficha: esos campos no se muestran.
 */
export function SlideForm({
  slide,
  nextOrder,
  product = null,
}: {
  slide: HomeSlide | null;
  nextOrder: number;
  product?: ProductOption | null;
}) {
  const linked = slide?.product ?? null;
  const productName = linked?.name ?? product?.name ?? null;
  const prefix = slide ? `d-${slide.id.slice(0, 8)}` : product ? "nueva-producto" : "nueva";
  const fieldId = (name: string) => `${prefix}-${name}`;
  const [state, action, pending] = useActionState<SlideFormState, FormData>(saveSlideAction, {
    values: slide
      ? valuesOf(slide)
      : product
        ? newProductValues(product, nextOrder)
        : { ...EMPTY, order: String(nextOrder) },
    errors: {},
    saved: false,
  });
  const { values, errors } = state;
  const summary = Object.entries(errors).map(([name, message]) => ({
    fieldId: name === "form" ? undefined : fieldId(name),
    message,
  }));
  const field = (name: keyof SlideFormValues) => ({
    name,
    defaultValue: String(values[name]),
    error: errors[name],
  });

  return (
    <form action={action} noValidate aria-busy={pending} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={slide?.id ?? ""} />
      <input type="hidden" name="productId" value={values.productId} />
      <FormErrorSummary errors={summary} />
      {state.saved ? <LiveNotice message="Diapositiva guardada." /> : null}

      {productName ? (
        <p className="rounded-xl bg-soft-blue p-4 text-sm font-bold">
          Producto: {productName}. La tarjeta inclinada muestra su precio y el botón lleva a su
          ficha.
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div id={fieldId("eyebrow")} className="scroll-mt-24 sm:col-span-2">
          <TextField
            label="Etiqueta superior"
            maxLength={SLIDE_LIMITS.eyebrow}
            hint="La píldora blanca de arriba. Ej.: «Mobiliario infantil · Hogar y educación»."
            {...field("eyebrow")}
          />
        </div>
        <div id={fieldId("title")} className="scroll-mt-24">
          <TextField
            label="Título"
            maxLength={SLIDE_LIMITS.title}
            hint={productName ? FROM_PRODUCT : "Ej.: «Muebles que invitan a»."}
            placeholder={productName ?? undefined}
            {...field("title")}
          />
        </div>
        {productName ? null : (
          <div id={fieldId("highlight")} className="scroll-mt-24">
            <TextField
              label="Texto destacado"
              maxLength={SLIDE_LIMITS.highlight}
              hint="Va en la tarjeta blanca inclinada. Ej.: «aprender jugando»."
              {...field("highlight")}
            />
          </div>
        )}
        <div id={fieldId("body")} className="scroll-mt-24 sm:col-span-2">
          <TextareaField
            label="Texto"
            rows={3}
            maxLength={SLIDE_LIMITS.body}
            {...(productName
              ? { hint: FROM_PRODUCT, placeholder: linked?.summary ?? undefined }
              : {})}
            {...field("body")}
          />
        </div>
        <div id={fieldId("primaryLabel")} className="scroll-mt-24">
          <TextField
            label="Botón principal: texto"
            maxLength={SLIDE_LIMITS.label}
            {...(productName ? { hint: FROM_PRODUCT, placeholder: "Ver producto" } : {})}
            {...field("primaryLabel")}
          />
        </div>
        {productName ? null : (
          <div id={fieldId("primaryHref")} className="scroll-mt-24">
            <TextField
              label="Botón principal: lleva a"
              maxLength={SLIDE_LIMITS.href}
              hint="Una página de la tienda, p. ej. /catalogo o /catalogo/mesas."
              {...field("primaryHref")}
            />
          </div>
        )}
        <div id={fieldId("secondaryLabel")} className="scroll-mt-24">
          <TextField
            label="Segundo botón: texto (opcional)"
            maxLength={SLIDE_LIMITS.label}
            {...field("secondaryLabel")}
          />
        </div>
        <div id={fieldId("secondaryHref")} className="scroll-mt-24">
          <TextField
            label="Segundo botón: lleva a (opcional)"
            maxLength={SLIDE_LIMITS.href}
            hint="Ej.: /servicios/solicitar."
            {...field("secondaryHref")}
          />
        </div>
        <div id={fieldId("bubble")} className="scroll-mt-24 sm:col-span-2">
          <TextField
            label="Globo de diálogo (opcional)"
            maxLength={SLIDE_LIMITS.bubble}
            hint="El globito junto a la imagen. Ej.: «¡Le doy color a tu librero!»."
            {...field("bubble")}
          />
        </div>
        <div id={fieldId("tint")} className="scroll-mt-24">
          <SelectField
            label="Color de fondo"
            options={SLIDE_TINTS.map((t) => ({ value: t, label: SLIDE_TINT_LABEL[t] }))}
            {...field("tint")}
          />
        </div>
        <div id={fieldId("illustration")} className="scroll-mt-24">
          <SelectField
            label={
              productName
                ? "Animalito (si ni el producto tiene foto)"
                : "Animalito (si no hay foto)"
            }
            options={[
              { value: "", label: "Ninguno (solo texto)" },
              ...SLIDE_ILLUSTRATIONS.map((i) => ({ value: i, label: SLIDE_ILLUSTRATION_LABEL[i] })),
            ]}
            {...field("illustration")}
          />
        </div>
        <div id={fieldId("order")} className="scroll-mt-24">
          <TextField
            label="Orden"
            inputMode="numeric"
            maxLength={2}
            hint="1 = primera del carrusel."
            {...field("order")}
          />
        </div>
        <div className="flex items-end">
          <Checkbox
            name="active"
            value="1"
            defaultChecked={values.active}
            label="Mostrar en la portada"
          />
        </div>
      </div>

      <div>
        <Button type="submit" disabled={pending}>
          {slide
            ? "Guardar cambios"
            : product
              ? "Crear diapositiva de producto"
              : "Crear diapositiva"}
        </Button>
      </div>
    </form>
  );
}
