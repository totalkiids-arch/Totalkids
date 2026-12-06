"use client";

import { useState } from "react";

import type { ProductBadgeTone } from "../domain/product";
import {
  firstGeneralPhoto,
  photoTint,
  referencePhotoNote,
  variantPhotoIndex,
  type ProductDetail,
  type ProductVariant,
} from "../domain/product-detail";
import { BeeswaxSeal } from "./beeswax-seal";
import { ProductPhoto } from "./product-photo";

const BADGE_TONE: Record<ProductBadgeTone, string> = {
  sale: "bg-brand-red text-white",
  line: "bg-brand-navy text-white",
  new: "bg-brand-green text-white",
  top: "bg-brand-blue text-white",
};

type ProductGalleryProps = {
  product: Pick<ProductDetail, "badge" | "beeswaxFinish" | "categories" | "images" | "optionName">;
  /**
   * Variante elegida (el selector de la ficha). Si tiene foto propia, se muestra
   * esa; si no, las fotos con zona de color marcada se pintan con su color.
   */
  variant?: Pick<ProductVariant, "sku" | "swatch"> | null;
};

/** Foto principal y miniaturas para cambiarla. Con una sola foto no hay miniaturas. */
export function ProductGallery({ product, variant = null }: ProductGalleryProps) {
  const sku = variant?.sku ?? null;
  const [index, setIndex] = useState(() => Math.max(0, variantPhotoIndex(product.images, sku)));
  const [shownSku, setShownSku] = useState(sku);
  // Al elegir otra variante con foto propia, se pasa a esa foto (ajuste durante el render).
  // Si no tiene, y se estaba viendo la foto real de otra variante, vuelve a la primera general.
  if (sku !== shownSku) {
    setShownSku(sku);
    const own = variantPhotoIndex(product.images, sku);
    if (own >= 0) setIndex(own);
    else if (product.images[index]?.variantSku) setIndex(firstGeneralPhoto(product.images));
  }
  const image = product.images[index] ?? null;
  const imageTint = photoTint(product.images, image, variant);
  // El aviso «Color referencial» sale solo cuando el color ya quedó pintado en esta foto.
  const [paintedSrc, setPaintedSrc] = useState<string | null>(null);
  const painted = imageTint !== null && image !== null && paintedSrc === image.src;
  // Sin zona marcada no se pinta: la foto muestra el color base y se avisa.
  const referenceNote = referencePhotoNote(product.optionName, image);
  const showJunji = product.categories.includes("junji");
  const showBeeswax = product.beeswaxFinish;

  return (
    <div className="flex min-w-0 flex-col gap-3.5">
      <div className="relative overflow-hidden rounded-[28px] border-2 border-border bg-surface p-4 sm:rounded-[36px] sm:p-6">
        {product.badge ? (
          <span
            className={`absolute top-5 left-5 z-10 -rotate-4 rounded-full px-3.5 py-1.5 text-[13px] font-extrabold ${BADGE_TONE[product.badge.tone]}`}
          >
            {product.badge.label}
          </span>
        ) : null}
        {showJunji ? (
          <span className="absolute top-5 right-5 z-10 rotate-4 rounded-full bg-brand-yellow px-3.5 py-1.5 text-[13px] font-extrabold text-brand-navy">
            Línea JUNJI
          </span>
        ) : null}
        <ProductPhoto
          image={image}
          sizes="(min-width: 1024px) 640px, 92vw"
          preload
          tint={imageTint}
          onTinted={(ok) => setPaintedSrc(ok && image ? image.src : null)}
        />
        {showBeeswax ? (
          <BeeswaxSeal className="absolute right-4 bottom-4 z-10 size-28 -rotate-8 sm:right-5 sm:bottom-5 sm:size-36" />
        ) : null}
      </div>
      {painted ? (
        <p className="text-center text-[13px] font-bold text-text-secondary">
          Color referencial: el tono real de la melamina puede variar según tu pantalla.
        </p>
      ) : null}
      {referenceNote ? (
        <p className="text-center text-[13px] font-bold text-text-secondary">{referenceNote}</p>
      ) : null}

      {product.images.length > 1 ? (
        <ul aria-label="Fotos del producto" className="grid grid-cols-4 gap-3 sm:grid-cols-5">
          {product.images.map((photo, i) => (
            <li key={photo.src}>
              <button
                type="button"
                aria-label={`Ver foto ${i + 1} de ${product.images.length}`}
                aria-pressed={i === index}
                onClick={() => setIndex(i)}
                className={`block w-full overflow-hidden rounded-[18px] bg-surface p-1 ${i === index ? "border-3 border-brand-navy" : "border-2 border-chip-border hover:border-brand-navy"}`}
              >
                <span aria-hidden>
                  <ProductPhoto
                    image={{ ...photo, alt: "" }}
                    sizes="120px"
                    className="rounded-xl"
                  />
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
