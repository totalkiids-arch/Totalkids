import { site } from "@/shared/config/site";

import { definedOrNull } from "../domain/contact";
import { whatsappUrl } from "../domain/whatsapp";

/** Logo de WhatsApp (glifo del teléfono en el globo). */
function WhatsAppLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <path
        fill="currentColor"
        d="M16.04 3C9.06 3 3.4 8.64 3.4 15.6c0 2.23.59 4.4 1.7 6.32L3.3 28.5l6.75-1.77a12.6 12.6 0 0 0 6 1.52h.01c6.97 0 12.64-5.65 12.64-12.6S23.02 3 16.04 3Zm0 23.12h-.01a10.5 10.5 0 0 1-5.35-1.46l-.38-.23-4 1.05 1.07-3.9-.25-.4a10.43 10.43 0 0 1-1.6-5.58C5.52 9.8 10.24 5.1 16.05 5.1c2.81 0 5.45 1.1 7.44 3.08a10.43 10.43 0 0 1 3.08 7.43c0 5.8-4.72 10.5-10.53 10.5Zm5.77-7.87c-.32-.16-1.87-.92-2.16-1.02-.29-.11-.5-.16-.71.16-.21.31-.82 1.02-1 1.23-.18.21-.37.24-.68.08-.32-.16-1.34-.49-2.54-1.57-.94-.84-1.58-1.87-1.76-2.19-.18-.31-.02-.48.14-.64.14-.14.32-.37.47-.55.16-.18.21-.31.32-.52.1-.21.05-.4-.03-.55-.08-.16-.71-1.71-.97-2.34-.26-.62-.52-.53-.71-.54h-.61c-.21 0-.55.08-.84.4-.29.31-1.1 1.07-1.1 2.62 0 1.54 1.13 3.04 1.29 3.25.16.21 2.22 3.39 5.38 4.75.75.32 1.34.52 1.8.66.75.24 1.44.2 1.98.12.6-.09 1.87-.76 2.13-1.5.26-.74.26-1.37.18-1.5-.08-.13-.29-.21-.6-.37Z"
      />
    </svg>
  );
}

const BUTTON =
  "pointer-events-auto grid size-14 place-items-center rounded-full bg-[#25D366] text-white shadow-lg sm:size-16";

/**
 * Botón flotante de WhatsApp (esquina inferior derecha). Abre el chat con el
 * número de `site.whatsapp`. Mientras el número no esté definido no se muestra
 * en producción; en desarrollo aparece desactivado para revisar el diseño.
 */
export function WhatsAppButton() {
  const number = definedOrNull(site.whatsapp);
  const url = number ? whatsappUrl(number) : null;
  if (!url && process.env.NODE_ENV === "production") return null;

  return (
    <div className="pointer-events-none fixed right-3 bottom-3 z-40 sm:right-5 sm:bottom-5 print:hidden">
      {url ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Escríbenos por WhatsApp (se abre en otra pestaña)"
          title="Escríbenos por WhatsApp"
          className={`${BUTTON} transition-transform motion-safe:hover:scale-110 motion-safe:active:scale-95`}
        >
          <WhatsAppLogo className="size-8 sm:size-9" />
        </a>
      ) : (
        <span
          role="img"
          aria-label="WhatsApp: falta configurar el número"
          title="Falta configurar el número de WhatsApp (site.whatsapp)"
          className={`${BUTTON} cursor-not-allowed opacity-60`}
        >
          <WhatsAppLogo className="size-8 sm:size-9" />
        </span>
      )}
    </div>
  );
}
