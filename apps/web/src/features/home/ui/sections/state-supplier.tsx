import Image, { type StaticImageData } from "next/image";

import { StateSupplierSeal } from "@/shared/ui/brand/state-supplier-seal";

import chilecompra from "../../assets/clientes/chilecompra.webp";
import webpayPlus from "../../assets/clientes/webpay-plus.webp";

/** Sellos de compra pública y medio de pago que acompañan al de proveedores del Estado. */
const BADGES: readonly { src: StaticImageData; alt: string }[] = [
  { src: chilecompra, alt: "Dirección ChileCompra" },
  {
    src: webpayPlus,
    alt: "Pago con Webpay Plus de Transbank: Visa, Mastercard, Magna, American Express, Diners Club y Redcompra",
  },
];

/**
 * Franja con el sello de proveedores del Estado, ChileCompra y Webpay Plus,
 * seguida de «Nuestros clientes».
 */
export function StateSupplier() {
  return (
    <section aria-label="Proveedores del Estado" className="mx-auto max-w-7xl px-4 pb-6 sm:px-6">
      <ul
        aria-label="Proveedores del Estado, compras públicas y medios de pago"
        className="flex flex-wrap items-center justify-center gap-x-10 gap-y-6 rounded-[28px] bg-surface px-6 py-6 shadow-[0_2px_0_var(--color-border)] sm:py-7"
      >
        <li>
          <StateSupplierSeal sizes="300px" className="max-h-16 sm:max-h-20" />
        </li>
        {BADGES.map((badge) => (
          <li key={badge.alt}>
            <Image
              src={badge.src}
              alt={badge.alt}
              sizes="260px"
              className="h-auto max-h-16 w-auto max-w-[260px] sm:max-h-20"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
