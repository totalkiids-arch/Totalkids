"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";

import { site } from "@/shared/config/site";
import { StateSupplierSeal } from "@/shared/ui/brand/state-supplier-seal";
import { Button, ButtonLink } from "@/shared/ui/button";
import { notifyCartChanged } from "@/shared/ui/cart-signal";
import { Checkbox, TextField } from "@/shared/ui/form";
import {
  BagPlusIcon,
  CheckIcon,
  ChildIcon,
  MailIcon,
  PhoneIcon,
  StarIcon,
  TruckIcon,
} from "@/shared/ui/icons";
import { Modal } from "@/shared/ui/modal";

import { formatClp, isOnSale, levelsLabel } from "../domain/product";
import {
  cheapestOption,
  clampQuantity,
  isMadeToOrder,
  discountPercent,
  findVariant,
  initialOption,
  lineTotal,
  maxQuantity,
  pricesVary,
  stockStatus,
  validatePersonalization,
  type ProductDetail,
  type ProductVariant,
} from "../domain/product-detail";
import { OldPrice, SALE_PRICE_COLOR } from "./price-tag";
import { ProductGallery } from "./product-gallery";

/** Agrega al carrito en el servidor (lo implementa la feature cart). */
export type AddToCart = (request: {
  slug: string;
  sku: string;
  quantity: number;
  extras: string[];
  texts: Record<string, string>;
}) => Promise<{ ok: true } | { ok: false; error: string }>;

/**
 * Galería + información y compra de la ficha (RF-03, RF-04). La variante elegida
 * define precio, SKU y stock. Todo se fabrica a pedido: sin unidades terminadas
 * (o si se piden más de las que hay) la compra queda como reserva. Con las
 * compras pausadas desde el panel, el aviso reemplaza a los botones de compra.
 */
export function ProductShowcase({
  product,
  addToCart,
  pausedNotice = null,
}: {
  product: ProductDetail;
  addToCart: AddToCart;
  /** Aviso de compras pausadas; null = se puede comprar. */
  pausedNotice?: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [option, setOption] = useState<string | null>(() => initialOption(product));
  const [quantity, setQuantity] = useState(1);
  const [chosenExtras, setChosenExtras] = useState<ReadonlySet<string>>(new Set());
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [added, setAdded] = useState<string | null>(null);
  const textRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const variant = findVariant(product, option) as ProductVariant;
  const madeToOrder = isMadeToOrder(variant, quantity);
  const extras = product.extras.filter((e) => chosenExtras.has(e.id));
  const total = lineTotal(variant, extras, quantity);
  const showPrices = pricesVary(product);
  const budgetOption = cheapestOption(product);
  const eyebrow = [product.category, levelsLabel(product.levels)].filter(Boolean).join(" · ");

  function selectOption(next: string | null) {
    setOption(next);
    const nextVariant = findVariant(product, next);
    if (nextVariant) setQuantity((q) => clampQuantity(q));
    setAdded(null);
  }

  function toggleExtra(id: string, checked: boolean) {
    setChosenExtras((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
    if (!checked) setErrors(({ [id]: _, ...rest }) => rest);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pausedNotice) return;

    const found: Record<string, string> = {};
    for (const extra of extras) {
      const error = validatePersonalization(extra, texts[extra.id] ?? "");
      if (error) found[extra.id] = error;
    }
    setErrors(found);
    const firstInvalid = Object.keys(found)[0];
    if (firstInvalid) {
      textRefs.current[firstInvalid]?.focus();
      return;
    }

    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const buyNow = submitter?.value === "comprar";
    setServerError(null);
    setAdded(null);
    startTransition(async () => {
      const result = await addToCart({
        slug: product.slug,
        sku: variant.sku,
        quantity,
        extras: extras.map((e) => e.id),
        texts: Object.fromEntries(extras.map((e) => [e.id, texts[e.id] ?? ""])),
      });
      if (!result.ok) {
        setServerError(result.error);
        return;
      }
      notifyCartChanged();
      if (buyNow) {
        router.push("/checkout");
        return;
      }
      const detail = variant.option ? ` (${variant.option})` : "";
      setAdded(
        `Agregaste ${quantity} × ${product.name}${detail} al carrito${madeToOrder ? " como reserva a pedido" : ""}.`,
      );
    });
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <ProductGallery product={product} variant={variant} />

      <form onSubmit={onSubmit} noValidate className="flex min-w-0 flex-col gap-4.5">
        {eyebrow ? (
          <p className="text-sm font-extrabold tracking-[1.5px] text-brand-purple uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-[34px] leading-[1.05] font-extrabold sm:text-5xl">{product.name}</h1>
        {product.summary ? <p className="text-[17px] text-text-body">{product.summary}</p> : null}

        <PriceBox product={product} variant={variant} />
        <CustomOrderContact />
        <input type="hidden" name="sku" value={variant.sku} />

        {product.optionName && product.variants.length > 1 ? (
          <fieldset className="flex flex-col">
            <legend className="mb-2.5 font-extrabold">{product.optionName}</legend>
            <div className="flex flex-wrap gap-2.5">
              {product.variants.map((v) => {
                const onOrder = v.available <= 0;
                const budget = v.option !== null && v.option === budgetOption;
                return (
                  <label key={v.sku} className="cursor-pointer">
                    <input
                      type="radio"
                      name="opcion"
                      value={v.option ?? ""}
                      checked={option === v.option}
                      onChange={() => selectOption(v.option)}
                      className="peer sr-only"
                    />
                    <span
                      className={`flex min-h-12 items-center gap-2.5 rounded-2xl border-2 border-chip-border bg-surface px-5 text-[15px] font-extrabold peer-checked:border-brand-navy peer-checked:bg-brand-navy peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-blue ${showPrices ? "py-2" : ""}`}
                    >
                      {v.swatch ? (
                        <span
                          aria-hidden
                          className="size-6 shrink-0 rounded-full border-2 border-chip-border shadow-[inset_0_0_0_2px_rgb(255_255_255/0.6)]"
                          style={{ backgroundColor: v.swatch }}
                        />
                      ) : null}
                      <span className="flex flex-col leading-tight">
                        <span>{v.option}</span>
                        {showPrices ? (
                          <span className="text-sm font-bold opacity-80">{formatClp(v.price)}</span>
                        ) : null}
                        {budget ? (
                          <span className="mt-1 self-start rounded-full bg-brand-green px-2 py-0.5 text-[11px] font-extrabold tracking-wide text-white uppercase">
                            Opción económica
                          </span>
                        ) : null}
                      </span>
                      {onOrder ? <span className="sr-only"> (a pedido)</span> : null}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ) : null}

        {product.extras.length > 0 ? (
          <fieldset className="flex flex-col gap-1 rounded-[20px] border-2 border-dashed border-chip-border px-4.5 pt-1 pb-3.5">
            <legend className="px-1.5 font-extrabold">Hazlo especial</legend>
            {product.extras.map((extra) => {
              const checked = chosenExtras.has(extra.id);
              return (
                <div key={extra.id} className="flex flex-col gap-1">
                  <Checkbox
                    name="extras"
                    value={extra.id}
                    checked={checked}
                    onChange={(e) => toggleExtra(extra.id, e.currentTarget.checked)}
                    label={
                      <>
                        {extra.label}{" "}
                        <span className="text-text-secondary">(+{formatClp(extra.price)})</span>
                      </>
                    }
                  />
                  {checked && extra.personalization ? (
                    <TextField
                      ref={(el) => {
                        textRefs.current[extra.id] = el;
                      }}
                      name={`texto-${extra.id}`}
                      label={extra.personalization.label}
                      hint={`${extra.personalization.hint} (${(texts[extra.id] ?? "").length}/${extra.personalization.maxLength})`}
                      error={errors[extra.id]}
                      required
                      maxLength={extra.personalization.maxLength}
                      autoComplete="off"
                      value={texts[extra.id] ?? ""}
                      onChange={(e) => {
                        const value = e.currentTarget.value;
                        setTexts((t) => ({ ...t, [extra.id]: value }));
                      }}
                      className="mb-2 ml-7.5"
                    />
                  ) : null}
                </div>
              );
            })}
            <Link href="/servicios" className="text-sm font-extrabold">
              Ver todos los servicios especiales
            </Link>
          </fieldset>
        ) : null}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-[18px] bg-surface px-3.5 py-2.5 shadow-[0_2px_0_var(--color-border)]">
          <StateSupplierSeal sizes="256px" className="h-10! shrink-0 sm:h-12!" />
          <p className="min-w-48 flex-1 text-sm font-bold text-text-body">
            Vendemos a instituciones públicas vía ChileCompra
          </p>
        </div>

        {pausedNotice ?? (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <QuantityStepper
                value={quantity}
                max={maxQuantity()}
                onChange={(q) => {
                  setQuantity(q);
                  setAdded(null);
                }}
              />
              <Button
                type="submit"
                name="intencion"
                value="agregar"
                disabled={pending}
                size="lg"
                className="min-h-13.5 flex-[1_1_200px]"
              >
                <BagPlusIcon size={22} />
                {madeToOrder ? "Reservar a pedido" : "Agregar al carrito"}
              </Button>
            </div>

            {madeToOrder ? (
              <p className="rounded-[20px] bg-soft-blue px-4 py-3 text-[15px] text-text-body">
                <strong className="text-text-primary">
                  {variant.available > 0
                    ? `Tenemos ${variant.available} ${variant.available === 1 ? "unidad terminada" : "unidades terminadas"}; el resto se fabrica a pedido.`
                    : "Se fabrica a pedido."}
                </strong>{" "}
                Reservas ahora y lo fabricamos
                {product.leadTime ? ` en ${product.leadTime}` : ""}. Luego coordinamos contigo el
                despacho o el retiro en el taller.
              </p>
            ) : null}

            {total !== null && quantity > 1 ? (
              <p aria-live="polite" className="text-right font-extrabold">
                Total: <span className="font-heading text-2xl">{formatClp(total)}</span>
              </p>
            ) : null}

            <Button
              type="submit"
              name="intencion"
              value="comprar"
              variant="accent"
              size="lg"
              disabled={pending}
              className="min-h-13.5"
            >
              {madeToOrder ? "Reservar ahora" : "Comprar ahora"}
            </Button>
          </>
        )}

        <div role="status" className="empty:hidden">
          {serverError ? (
            <p className="rounded-[20px] bg-soft-red px-4 py-3 font-bold text-brand-red-deep">
              {serverError}
            </p>
          ) : null}
        </div>

        <ul className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2.5 text-sm font-bold">
          <li className="flex items-center gap-2.5 rounded-[18px] bg-soft-blue px-3.5 py-3">
            <TruckIcon size={22} className="shrink-0 text-brand-blue" />
            {product.leadTime ? `Fabricación en ${product.leadTime}` : "Despacho [PLAZO]"}
          </li>
          <li className="flex items-center gap-2.5 rounded-[18px] bg-soft-green px-3.5 py-3">
            <StarIcon size={22} className="shrink-0 text-brand-green" />
            Garantía{" "}
            {product.warrantyMonths === null ? "[MESES]" : `${product.warrantyMonths} meses`}
          </li>
          <li className="flex items-center gap-2.5 rounded-[18px] bg-cream px-3.5 py-3">
            <ChildIcon size={22} className="shrink-0 text-yellow-ink" />
            {product.highlight}
          </li>
        </ul>

        <Modal
          open={added !== null}
          onClose={() => setAdded(null)}
          title="¡Agregado al carrito!"
          description={added ?? undefined}
          footer={
            <>
              <Button variant="outline" size="lg" onClick={() => setAdded(null)}>
                Seguir comprando
              </Button>
              <ButtonLink href="/carrito" size="lg">
                Ir al carrito
              </ButtonLink>
            </>
          }
        >
          <div className="flex items-start gap-3 rounded-[20px] bg-soft-green px-4 py-3 text-text-body">
            <span
              aria-hidden
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-green text-lg font-extrabold text-white"
            >
              <CheckIcon size={20} />
            </span>
            <p className="pt-1 text-[15px]">
              Puedes seguir descubriendo productos o revisar tu carrito para continuar con la
              compra.
            </p>
          </div>
        </Modal>
      </form>
    </div>
  );
}

function PriceBox({ product, variant }: { product: ProductDetail; variant: ProductVariant }) {
  const stock = stockStatus(variant);
  const percent = discountPercent(variant.price, variant.compareAtPrice);
  return (
    <div className="flex flex-col gap-2 rounded-3xl bg-surface px-5 py-4 shadow-[0_2px_0_var(--color-border)]">
      {isOnSale(product) && variant.compareAtPrice !== null ? (
        <div className="flex flex-col gap-3">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-sm font-extrabold tracking-wide text-text-secondary uppercase">
              Precio anterior
            </span>
            <OldPrice amount={variant.compareAtPrice} className="text-2xl" />
          </p>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-soft-red px-4 py-3">
            <span className="flex flex-col">
              <span
                className={`text-sm font-extrabold tracking-wide ${SALE_PRICE_COLOR} uppercase`}
              >
                Precio oferta
              </span>
              <strong
                className={`font-heading text-5xl leading-tight font-extrabold ${SALE_PRICE_COLOR} sm:text-6xl`}
              >
                {formatClp(variant.price)}
              </strong>
            </span>
            {percent !== null ? (
              <span className="rounded-full bg-brand-red-deep px-4 py-2 text-lg font-extrabold text-white">
                Ahorras {percent}%
              </span>
            ) : null}
          </p>
        </div>
      ) : (
        <p className="flex flex-col">
          <span className="text-sm font-extrabold tracking-wide text-text-secondary uppercase">
            Precio
          </span>
          <strong className="font-heading text-5xl leading-tight font-extrabold sm:text-6xl">
            {formatClp(variant.price)}
          </strong>
        </p>
      )}
      <p className="text-sm text-text-secondary">SKU {variant.sku}</p>
      <p
        aria-live="polite"
        className={`flex items-center gap-2 text-sm font-extrabold ${stock.kind === "made-to-order" ? "text-brand-blue" : "text-brand-green"}`}
      >
        <span
          aria-hidden
          className={`size-2.5 rounded-full ${stock.kind === "made-to-order" ? "bg-brand-blue" : "bg-brand-green"}`}
        />
        {stock.kind === "in-stock"
          ? "En stock: listo para entregar"
          : stock.kind === "low"
            ? `En stock: ${stock.units} ${stock.units === 1 ? "unidad terminada" : "unidades terminadas"}`
            : "A pedido: se fabrica al reservar"}
      </p>
    </div>
  );
}

/** Muebles a medida: contacto directo por correo o WhatsApp, y plazo de fabricación. */
function CustomOrderContact() {
  const phoneDigits = site.phone.replace(/\s/g, "");
  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl bg-surface px-5 py-4 text-center shadow-[0_2px_0_var(--color-border)]">
      <p className="text-[15px] text-text-secondary">
        Diseñamos muebles a medida, solo contáctanos por WhatsApp o al correo.
      </p>
      <a
        href={`mailto:${site.email}`}
        className="inline-flex items-center gap-2 text-lg font-extrabold break-all text-text-primary sm:text-xl"
      >
        <MailIcon className="shrink-0" />
        {site.email}
      </a>
      <a
        href={site.whatsapp ? `https://wa.me/${site.whatsapp}` : `tel:${phoneDigits}`}
        target={site.whatsapp ? "_blank" : undefined}
        rel={site.whatsapp ? "noopener noreferrer" : undefined}
        className="inline-flex items-center gap-2 text-lg font-extrabold text-text-primary sm:text-xl"
      >
        <PhoneIcon className="shrink-0" />
        {phoneDigits}
      </a>
      <p className="text-[15px] text-text-secondary">
        Envíos para todo Chile. Tiempo de fabricación de 3 – 5 días hábiles.
      </p>
    </div>
  );
}

interface QuantityStepperProps {
  value: number;
  max: number;
  onChange: (value: number) => void;
}

function QuantityStepper({ value, max, onChange }: QuantityStepperProps) {
  const button =
    "flex size-11 items-center justify-center rounded-full bg-cream text-[22px] font-extrabold hover:bg-soft-yellow disabled:cursor-not-allowed disabled:opacity-45";
  return (
    <div
      role="group"
      aria-label="Cantidad"
      className="flex items-center rounded-full border-2 border-chip-border bg-surface p-1"
    >
      <button
        type="button"
        aria-label="Quitar uno"
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
        className={button}
      >
        −
      </button>
      <output aria-live="polite" className="min-w-10 text-center text-lg font-extrabold">
        {value}
      </output>
      <input type="hidden" name="cantidad" value={value} />
      <button
        type="button"
        aria-label="Agregar uno"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        className={button}
      >
        +
      </button>
    </div>
  );
}
