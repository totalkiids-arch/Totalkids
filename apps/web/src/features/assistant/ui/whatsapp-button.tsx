import { site } from "@/shared/config/site";

import { definedOrNull } from "../domain/contact";
import { WhatsAppLogo } from "@/shared/ui/brand/social-icons";

import { whatsappUrl } from "../domain/whatsapp";

/** Logo de WhatsApp (glifo del teléfono en el globo). */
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
