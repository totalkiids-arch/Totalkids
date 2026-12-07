import { formatPrice } from "@/shared/ui/format-price";

import type { ProductReference } from "../../domain/admin-product";

/**
 * Ficha del otro fabricante dentro del editor de un producto que salió del
 * catálogo externo: el equipo escribe su descripción y sube sus fotos mirando
 * el original. Nada de esto se publica (las fotos solo se enlazan).
 */
export function ReferencePanel({ reference }: { reference: ProductReference }) {
  const paragraphs = (reference.description ?? "").split(/\n{2,}/).filter(Boolean);
  return (
    <details
      open
      className="mb-6 rounded-2xl border-2 border-dashed border-chip-border bg-background px-5 py-4"
    >
      <summary className="cursor-pointer text-lg font-extrabold">
        Referencia: {reference.name} ({reference.sourceLabel})
      </summary>
      <div className="mt-3 flex flex-col gap-4 text-sm">
        <p className="font-bold text-brand-red">
          Solo para inspirarte: escribe la descripción con tus palabras y sube fotos propias. El
          texto y las fotos de {reference.sourceLabel} no se pueden publicar (la tienda no deja
          publicar una descripción copiada).
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-text-secondary">
          {reference.price !== null ? (
            <span>
              Precio en su sitio: <strong>{formatPrice(reference.price)}</strong>
            </span>
          ) : (
            <span>Precio en su sitio: a cotizar</span>
          )}
          {reference.dimensions ? <span>Medidas: {reference.dimensions}</span> : null}
          {reference.url ? (
            <a
              href={reference.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-extrabold text-brand-blue underline"
            >
              Ver en {reference.sourceLabel} (otra pestaña)
            </a>
          ) : null}
        </p>

        {reference.imageUrls.length > 0 ? (
          <ul aria-label="Fotos de referencia" className="grid grid-cols-4 gap-2 sm:grid-cols-8">
            {reference.imageUrls.map((src, i) => (
              <li key={src}>
                <a
                  href={src}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Foto de referencia ${String(i + 1)} (se abre en otra pestaña)`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- foto del sitio de origen: solo se enlaza */}
                  <img
                    src={src}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="aspect-square w-full rounded-md border border-border bg-surface object-contain"
                  />
                </a>
              </li>
            ))}
          </ul>
        ) : null}

        {reference.details.length > 0 ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            {reference.details.map((d) => (
              <div key={d.label} className="contents">
                <dt className="font-extrabold">{d.label}</dt>
                <dd>{d.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        {paragraphs.length > 0 ? (
          <div className="flex max-h-72 flex-col gap-2 overflow-y-auto rounded-lg bg-surface p-3">
            {paragraphs.map((p, i) => (
              <p key={i} className="whitespace-pre-line text-text-body">
                {p}
              </p>
            ))}
          </div>
        ) : null}
      </div>
    </details>
  );
}
