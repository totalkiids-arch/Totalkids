import Script from "next/script";

import { site } from "@/shared/config/site";

/**
 * Google Tag Manager (Google Analytics). Solo en producción, para no contar
 * las visitas de desarrollo; se monta en la tienda, nunca en el panel ni en
 * el seguimiento de pedidos.
 */
export function GoogleTagManager() {
  const id = site.googleTagManagerId;
  if (!id || process.env.NODE_ENV !== "production") return null;
  return (
    <Script id="gtm" strategy="afterInteractive">
      {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${JSON.stringify(id)});`}
    </Script>
  );
}
