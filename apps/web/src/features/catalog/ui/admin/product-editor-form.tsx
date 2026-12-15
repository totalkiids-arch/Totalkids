"use client";

import Link from "next/link";
import { useActionState, type ReactNode } from "react";

import { FormErrorSummary } from "@/shared/ui/admin/notice";
import { AdminMuted, AdminPanel } from "@/shared/ui/admin/panel";
import { Button, buttonClasses } from "@/shared/ui/button";
import { Checkbox, SelectField, TextareaField, TextField } from "@/shared/ui/form";
import { PlusIcon, TrashIcon } from "@/shared/ui/icons";

import {
  DIMENSIONS_MAX,
  PRODUCT_NAME_MAX,
  PRODUCT_STATUS_LABEL,
  TEXT_LIMIT,
  availableStock,
} from "../../domain/admin-product";
import { fieldId, isNewVariantId, type ProductFormValues } from "../../domain/admin-product-form";
import { LEVELS, MATERIALS } from "../../domain/product";
import { saveProductAction, type ProductFormState } from "./admin-catalog-actions";
import { BeeswaxSeal } from "../beeswax-seal";
import { JUNJI_COLORS, pickerColor, swatchFor } from "../../domain/color-swatch";
import type { ZoneColor } from "./color-zone-editor";
import { ImagePicker } from "./image-picker";
import { VariantPhotos } from "./variant-photos";

const NUMERIC = { inputMode: "numeric", autoComplete: "off" } as const;

/** Contenedor con el id del campo, para que el resumen de errores lleve hasta él. */
function Slot({
  path,
  className = "",
  children,
}: {
  path: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div id={fieldId(path)} className={`min-w-0 scroll-mt-24 ${className}`}>
      {children}
    </div>
  );
}

function CheckboxGroup({
  legend,
  hint,
  error,
  name,
  options,
  checked,
}: {
  legend: string;
  hint?: string;
  error?: string;
  name: string;
  options: readonly { value: string; label: string }[];
  checked: readonly string[];
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-1" aria-invalid={error ? true : undefined}>
      <legend className="mb-1 text-sm font-extrabold">{legend}</legend>
      {hint ? <AdminMuted>{hint}</AdminMuted> : null}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-x-4">
        {options.map((option) => (
          <Checkbox
            key={option.value}
            name={name}
            value={option.value}
            label={option.label}
            defaultChecked={checked.includes(option.value)}
          />
        ))}
      </div>
      {error ? <p className="text-sm font-bold text-brand-red">{error}</p> : null}
    </fieldset>
  );
}

/** Colores de prueba del editor de zona: los de las variantes, o unos de ejemplo. */
function zoneColors(options: readonly string[]): ZoneColor[] {
  const fromVariants = options
    .map((label) => ({ label: label.trim(), hex: swatchFor(label) }))
    .filter((c): c is ZoneColor => c.label !== "" && c.hex !== null);
  const unique = fromVariants.filter(
    (c, i) => fromVariants.findIndex((o) => o.hex === c.hex) === i,
  );
  return unique.length > 0
    ? unique
    : ["Azul", "Verde", "Rojo", "Amarillo", "Rosado"].map((label) => ({
        label,
        hex: swatchFor(label) as string,
      }));
}

/** Formulario de producto. Funciona sin JavaScript: todo se valida y resuelve en el servidor. */
export function ProductEditorForm({
  productId,
  initial,
  categories,
}: {
  productId: string;
  initial: ProductFormValues;
  categories: readonly { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<ProductFormState, FormData>(saveProductAction, {
    values: initial,
    errors: {},
  });
  const { values, errors } = state;
  const multiple = values.variants.length > 1;
  const summary = Object.entries(errors).map(([path, message]) => ({
    fieldId: path === "form" ? undefined : fieldId(path),
    message,
  }));

  return (
    <form action={action} noValidate aria-busy={pending}>
      {/* Enter en un campo guarda (el primer botón de envío del formulario es el predeterminado). */}
      <button
        type="submit"
        name="intent"
        value="save"
        tabIndex={-1}
        aria-hidden
        className="sr-only"
      >
        Guardar producto
      </button>
      <input type="hidden" name="id" value={productId} />

      <FormErrorSummary errors={summary} />

      <div className="grid gap-x-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(260px,1fr)]">
        <div className="min-w-0">
          <AdminPanel title="Información del mueble">
            <div className="flex flex-col gap-4">
              <Slot path="name">
                <TextField
                  label="Nombre del producto"
                  name="name"
                  defaultValue={values.name}
                  maxLength={PRODUCT_NAME_MAX}
                  error={errors.name}
                  hint={`Hasta ${PRODUCT_NAME_MAX} caracteres.`}
                />
              </Slot>
              <Slot path="category">
                <SelectField
                  label="Categoría principal"
                  name="category"
                  defaultValue={values.category}
                  options={categories.map((c) => ({ value: c.id, label: c.name }))}
                  error={errors.category}
                />
              </Slot>
              <Slot path="categories">
                <CheckboxGroup
                  legend="También aparece en"
                  hint="Opcional. La categoría principal se incluye siempre."
                  name="categories"
                  options={categories.map((c) => ({ value: c.id, label: c.name }))}
                  checked={values.categories}
                  error={errors.categories}
                />
              </Slot>
              <Slot path="description">
                <TextareaField
                  label="Descripción"
                  name="description"
                  defaultValue={values.description}
                  rows={5}
                  error={errors.description}
                />
              </Slot>
              <Slot path="dimensions">
                <TextField
                  label="Medidas (ancho × fondo × alto)"
                  name="dimensions"
                  defaultValue={values.dimensions}
                  maxLength={DIMENSIONS_MAX}
                  hint="Opcional. Ej.: Ancho 1,0 m · Fondo 40 cm · Alto 50 cm."
                  error={errors.dimensions}
                />
              </Slot>
              <CheckboxGroup
                legend="Material"
                name="materials"
                options={MATERIALS.map((m) => ({ value: m.slug, label: m.label }))}
                checked={values.materials}
              />
              <div className="flex items-start gap-3 rounded-2xl bg-soft-yellow p-3.5">
                <BeeswaxSeal className="w-14 shrink-0" />
                <Checkbox
                  name="beeswax"
                  value="1"
                  label="Sellado con cera de abeja"
                  defaultChecked={values.beeswaxFinish}
                  description="Muestra el sello sobre la foto principal y, en la descripción, cómo protege la cera a la madera. Márcalo solo en muebles de madera terminados con cera."
                />
              </div>
              <CheckboxGroup
                legend="Nivel recomendado"
                hint="Filtra el catálogo por nivel. Sin nivel, el producto solo aparece sin ese filtro."
                name="levels"
                options={LEVELS.map((l) => ({ value: l.id, label: `${l.label} (${l.detail})` }))}
                checked={values.levels}
              />
            </div>
          </AdminPanel>

          <AdminPanel
            title="Variantes e inventario"
            description="Cada variante tiene SKU único, precio, stock y fotos propias. Disponible = físico − reservado. El stock de una variante guardada se cambia en Inventario, con motivo."
          >
            <Slot path="variants" className="flex flex-col gap-4">
              {errors.variants ? (
                <p className="text-sm font-bold text-brand-red">{errors.variants}</p>
              ) : null}
              <div className="flex flex-col gap-3 rounded-xl bg-soft-yellow/60 p-4 sm:flex-row sm:items-end">
                {multiple ? (
                  <Slot path="optionName" className="flex-1">
                    <TextField
                      label="Qué se elige entre variantes"
                      name="optionName"
                      defaultValue={values.optionName}
                      placeholder="Tamaño, Color…"
                      hint="Con «Color», la tienda muestra cada color con su muestra. Hasta 5 colores."
                      error={errors.optionName}
                    />
                  </Slot>
                ) : (
                  <>
                    <input type="hidden" name="optionName" value="" />
                    <p className="flex-1 text-sm text-text-secondary">
                      ¿Se vende en colores? Crea de una vez las variantes de la línea JUNJI.
                    </p>
                  </>
                )}
                <Button
                  type="submit"
                  name="intent"
                  value="junji-colors"
                  variant="outline"
                  className="shrink-0 self-start sm:mb-6 sm:self-auto"
                >
                  <span className="flex gap-0.5" aria-hidden>
                    {JUNJI_COLORS.map((color) => (
                      <span
                        key={color}
                        className="size-3 rounded-full border border-black/10"
                        style={{ background: swatchFor(color) ?? undefined }}
                      />
                    ))}
                  </span>
                  Usar colores JUNJI
                </Button>
              </div>
              <datalist id="colores-junji">
                {JUNJI_COLORS.map((color) => (
                  <option key={color} value={color} />
                ))}
              </datalist>
              {values.variants.map((variant, index) => {
                const at = (field: string) => `variants.${index}.${field}`;
                const removable = multiple && variant.reserved === 0;
                const isNew = isNewVariantId(variant.id);
                const swatch = multiple ? pickerColor(variant.color, variant.option) : null;
                const title =
                  variant.option.trim() || variant.sku.trim() || `Variante ${index + 1}`;
                return (
                  <fieldset
                    key={variant.id}
                    className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-background/50 p-4"
                  >
                    <legend className="sr-only">
                      Variante {index + 1}
                      {variant.option ? ` · ${variant.option}` : ""}
                    </legend>
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-2 font-extrabold" aria-hidden>
                        {swatch ? (
                          <span
                            className="size-5 shrink-0 rounded-full border border-black/15"
                            style={{ background: swatch }}
                          />
                        ) : null}
                        <span className="truncate">{title}</span>
                        <span className="text-xs font-bold text-text-secondary">
                          {isNew ? "· nueva" : `· ${String(index + 1)}`}
                        </span>
                      </span>
                      {multiple ? (
                        <Button
                          type="submit"
                          name="intent"
                          value={`remove-variant:${variant.id}`}
                          variant="ghost"
                          disabled={!removable}
                          aria-label={`Quitar variante ${index + 1}${variant.sku ? ` (${variant.sku})` : ""}`}
                          title={
                            removable ? undefined : "Tiene unidades reservadas: no se puede quitar."
                          }
                          className="min-h-11 shrink-0 px-3 text-sm"
                        >
                          <TrashIcon size={18} />
                          Quitar
                        </Button>
                      ) : null}
                    </div>
                    <input type="hidden" name="variant_id" value={variant.id} />
                    <div className="grid gap-3 sm:grid-cols-2">
                      {multiple ? (
                        <Slot path={at("option")}>
                          <div className="flex items-start gap-2">
                            <div className="min-w-0 flex-1">
                              <TextField
                                label="Opción"
                                name="variant_option"
                                defaultValue={variant.option}
                                placeholder="Azul, Turquesa, 1 plaza…"
                                list="colores-junji"
                                autoComplete="off"
                                hint="Un color JUNJI o el que quieras."
                                error={errors[at("option")]}
                              />
                            </div>
                            <label className="flex shrink-0 flex-col items-center gap-1.5 text-sm font-extrabold">
                              Muestra
                              <input
                                type="color"
                                name="variant_color"
                                defaultValue={pickerColor(variant.color, variant.option)}
                                aria-describedby={`${fieldId(at("option"))}-muestra`}
                                className="h-12 w-14 cursor-pointer rounded-xl border-2 border-chip-border bg-surface p-1"
                              />
                            </label>
                          </div>
                          <p
                            id={`${fieldId(at("option"))}-muestra`}
                            className="mt-1 text-[13px] text-text-secondary"
                          >
                            La muestra es el color que ve el cliente en la tienda. Con un nombre
                            conocido (Azul, Rojo…) se elige sola; si no, elígela aquí.
                          </p>
                        </Slot>
                      ) : (
                        <>
                          <input type="hidden" name="variant_option" value="" />
                          <input type="hidden" name="variant_color" value={variant.color} />
                        </>
                      )}
                      <Slot path={at("sku")}>
                        <TextField
                          label="SKU único"
                          name="variant_sku"
                          defaultValue={variant.sku}
                          autoComplete="off"
                          error={errors[at("sku")]}
                        />
                      </Slot>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <Slot path={at("price")}>
                        <TextField
                          label="Precio CLP"
                          name="variant_price"
                          defaultValue={variant.price}
                          hint="Entero, sin puntos."
                          error={errors[at("price")]}
                          {...NUMERIC}
                        />
                      </Slot>
                      <Slot path={at("compareAtPrice")}>
                        <TextField
                          label="Precio anterior"
                          name="variant_compare"
                          defaultValue={variant.compareAtPrice}
                          hint="Opcional (oferta)."
                          error={errors[at("compareAtPrice")]}
                          {...NUMERIC}
                        />
                      </Slot>
                      {isNew ? (
                        <Slot path={at("physical")}>
                          <TextField
                            label="Stock inicial"
                            name="variant_physical"
                            defaultValue={variant.physical}
                            hint="0 = a pedido."
                            error={errors[at("physical")]}
                            {...NUMERIC}
                          />
                        </Slot>
                      ) : (
                        <div className="flex min-w-0 flex-col gap-1.5">
                          <input type="hidden" name="variant_physical" value={variant.physical} />
                          <span className="text-sm font-extrabold">Stock físico</span>
                          <span className="flex h-12 items-center text-base">
                            {variant.physical} un.
                          </span>
                          <Link
                            href={`/admin/inventario?sku=${encodeURIComponent(variant.sku)}#ajuste`}
                            className="text-[13px] font-bold text-brand-blue underline-offset-4 hover:underline"
                          >
                            Ajustar en Inventario
                          </Link>
                        </div>
                      )}
                    </div>
                    <AdminMuted>
                      Reservado: {variant.reserved} · Disponible:{" "}
                      {availableStock({
                        physical: Number(variant.physical) || 0,
                        reserved: variant.reserved,
                      })}{" "}
                      un.
                      {multiple && !removable
                        ? " · Con unidades reservadas: no se puede quitar."
                        : ""}
                    </AdminMuted>
                    <VariantPhotos
                      productId={productId}
                      variantId={variant.id}
                      label={title}
                      productName={values.name}
                      images={values.images.filter((image) => image.variantId === variant.id)}
                      saved={!isNew}
                    />
                  </fieldset>
                );
              })}
              <Button
                type="submit"
                name="intent"
                value="add-variant"
                variant="outline"
                className="self-start"
              >
                <PlusIcon size={18} />
                Agregar variante
              </Button>
            </Slot>
          </AdminPanel>

          <AdminPanel
            title="Extras compatibles"
            description="Marca los extras que se ofrecen con este producto. Sin precio propio se usa el general del extra; si no tiene, queda «por confirmar» y no suma al total."
          >
            {values.extras.length === 0 ? (
              <AdminMuted>La tienda aún no tiene extras configurados.</AdminMuted>
            ) : (
              <div className="flex flex-col gap-4">
                {values.extras.map((extra, index) => {
                  const at = (field: string) => `extras.${index}.${field}`;
                  return (
                    <fieldset
                      key={extra.code}
                      className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-background/50 p-4"
                    >
                      <legend className="px-1 text-sm font-extrabold">{extra.name}</legend>
                      <input type="hidden" name="extra_code" value={extra.code} />
                      <Checkbox
                        name="extra_offered"
                        value={extra.code}
                        label={`Ofrecer ${extra.name.toLowerCase()}`}
                        defaultChecked={extra.offered}
                      />
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Slot path={at("price")}>
                          <TextField
                            label="Precio propio CLP"
                            name="extra_price"
                            defaultValue={extra.price}
                            hint={
                              extra.defaultPrice === null
                                ? "Opcional. Vacío = por confirmar."
                                : `Opcional. Vacío = ${extra.defaultPrice} (precio general).`
                            }
                            error={errors[at("price")]}
                            {...NUMERIC}
                          />
                        </Slot>
                        {extra.requiresText ? (
                          <Slot path={at("textMaxLength")}>
                            <TextField
                              label="Límite de caracteres"
                              name="extra_limit"
                              defaultValue={extra.textMaxLength}
                              hint={`Opcional, entre ${TEXT_LIMIT.min} y ${TEXT_LIMIT.max}.${
                                extra.defaultTextMaxLength === null
                                  ? ""
                                  : ` Vacío = ${extra.defaultTextMaxLength}.`
                              }`}
                              error={errors[at("textMaxLength")]}
                              {...NUMERIC}
                            />
                          </Slot>
                        ) : (
                          <input type="hidden" name="extra_limit" value="" />
                        )}
                      </div>
                      {errors[at("code")] ? (
                        <p className="text-sm font-bold text-brand-red">{errors[at("code")]}</p>
                      ) : null}
                    </fieldset>
                  );
                })}
              </div>
            )}
          </AdminPanel>
        </div>

        <div className="min-w-0">
          <AdminPanel title="Publicación">
            <Slot path="publish" className="flex flex-col gap-3">
              {values.status ? (
                <AdminMuted>Estado actual: {PRODUCT_STATUS_LABEL[values.status]}.</AdminMuted>
              ) : null}
              <Checkbox
                name="publish"
                value="1"
                label="Visible en el catálogo"
                defaultChecked={values.publish}
                description="Para publicar necesita categoría activa, precio en cada variante y al menos una imagen con descripción. Retirarlo conserva el producto y sus pedidos; solo impide nuevas compras."
              />
              {errors.publish ? (
                <p className="text-sm font-bold text-brand-red">{errors.publish}</p>
              ) : null}
            </Slot>
          </AdminPanel>

          <AdminPanel title="Imágenes">
            <ImagePicker
              productId={productId}
              images={values.images}
              colors={zoneColors(values.variants.map((v) => v.option))}
              variants={values.variants
                .filter((v) => !isNewVariantId(v.id))
                .map((v) => ({ id: v.id, label: v.option.trim() || v.sku }))}
              newImageAlt={values.newImageAlt}
              newImageVariant={values.newImageVariant}
              errors={errors}
            />
          </AdminPanel>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" name="intent" value="save" disabled={pending}>
          {pending ? "Guardando…" : "Guardar producto"}
        </Button>
        <Link href="/admin/productos" className={buttonClasses({ variant: "outline" })}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
