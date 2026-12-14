"use client";

import Link from "next/link";
import Script from "next/script";
import { useSyncExternalStore } from "react";

import {
  type AnalyticsConsent,
  readAnalyticsConsent,
  saveAnalyticsConsent,
  subscribeAnalyticsConsent,
} from "@/shared/lib/analytics-consent";
import { site } from "@/shared/config/site";
import { buttonClasses } from "@/shared/ui/button";

/** "pendiente" en el servidor: el aviso no se pinta hasta leer el navegador. */
type ConsentState = AnalyticsConsent | null | "pendiente";

function useAnalyticsConsent(): ConsentState {
  return useSyncExternalStore(subscribeAnalyticsConsent, readAnalyticsConsent, () => "pendiente");
}

/**
 * Google Tag Manager (Google Analytics), solo en producción y solo si el
 * visitante lo acepta en el aviso de cookies. Se monta en la tienda, nunca en
 * el panel ni en el seguimiento de pedidos.
 */
export function GoogleTagManager() {
  const consent = useAnalyticsConsent();
  const id = site.googleTagManagerId;
  if (!id || process.env.NODE_ENV !== "production") return null;
  if (consent === null) return <CookieNotice />;
  if (consent !== "aceptado") return null;
  return (
    <Script id="gtm" strategy="afterInteractive">
      {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${JSON.stringify(id)});`}
    </Script>
  );
}

function CookieNotice() {
  return (
    <section
      aria-label="Aviso de cookies"
      className="pointer-events-auto fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-3xl border-2 border-brand-navy bg-surface p-5 text-text-primary shadow-[0_8px_0_var(--color-brand-navy)] sm:bottom-5 print:hidden"
    >
      <p className="font-extrabold">¿Nos dejas contar tus visitas?</p>
      <p className="mt-1.5 text-[15px]">
        Con tu permiso usamos Google Analytics para saber cuántas personas visitan la tienda y qué
        páginas ven. El carrito y el pago funcionan igual si dices que no.{" "}
        <Link href="/politicas#privacidad" className="font-bold underline">
          Más información
        </Link>
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          className={buttonClasses({ variant: "primary" })}
          onClick={() => saveAnalyticsConsent("aceptado")}
        >
          Aceptar
        </button>
        <button
          type="button"
          className={buttonClasses({ variant: "outline" })}
          onClick={() => saveAnalyticsConsent("rechazado")}
        >
          Rechazar
        </button>
      </div>
    </section>
  );
}

/** En el pie: borra la respuesta para volver a mostrar el aviso. */
export function CookieSettingsButton({ className }: { className?: string }) {
  const consent = useAnalyticsConsent();
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        saveAnalyticsConsent(null);
        // Si ya estaba cargado, recargar es la única forma de detenerlo.
        if (consent === "aceptado") window.location.reload();
      }}
    >
      Preferencias de cookies
    </button>
  );
}
