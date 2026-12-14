import Link from "next/link";

import { site } from "@/shared/config/site";

/** Aviso de la tienda mientras las compras en línea están pausadas. */
export function PurchasesPausedNotice({
  message,
  className = "",
}: {
  message: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={`flex flex-col gap-2 rounded-3xl border-2 border-brand-yellow bg-soft-yellow px-5 py-4 text-text-body ${className}`}
    >
      <p className="font-heading text-xl font-extrabold text-text-primary">
        Compras pausadas temporalmente
      </p>
      <p>{message}</p>
      <p className="flex flex-wrap gap-x-4 gap-y-1 font-extrabold">
        {site.whatsapp ? (
          <a href={`https://wa.me/${site.whatsapp}`} target="_blank" rel="noopener noreferrer">
            WhatsApp {site.phone}
          </a>
        ) : null}
        <a href={`mailto:${site.salesEmail}`}>{site.salesEmail}</a>
        <Link href="/catalogo">Seguir viendo el catálogo</Link>
      </p>
    </div>
  );
}
