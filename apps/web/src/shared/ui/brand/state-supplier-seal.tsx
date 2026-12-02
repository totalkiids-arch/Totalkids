import Image from "next/image";

import sealImage from "./proveedores-del-estado.webp";

interface StateSupplierSealProps {
  /** Ancho con que se muestra, para que next/image sirva la resolución justa. */
  sizes: string;
  className?: string;
}

/** Sello «Somos proveedores del Estado» de la Dirección ChileCompra. */
export function StateSupplierSeal({ sizes, className = "" }: StateSupplierSealProps) {
  return (
    <Image
      src={sealImage}
      alt="Somos proveedores del Estado, Dirección ChileCompra"
      sizes={sizes}
      className={`h-auto w-auto max-w-full ${className}`}
    />
  );
}
