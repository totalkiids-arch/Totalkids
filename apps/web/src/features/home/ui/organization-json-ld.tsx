import { site } from "@/shared/config/site";
import { absoluteUrl } from "@/shared/config/site-url";
import logoImage from "@/shared/ui/brand/total-kids-logo.png";

/** Un dato del cliente aún pendiente ("[TU CORREO]") no debe llegar a los buscadores. */
function defined(value: string): string | undefined {
  return value.includes("[") ? undefined : value;
}

/**
 * Datos estructurados schema.org de la empresa (RNF-10), solo en la portada: le dicen a
 * Google quién es Total Kids, su logo y cómo contactarla. Los datos de contacto se
 * publican recién cuando el cliente los entrega.
 */
export function OrganizationJsonLd() {
  const url = absoluteUrl("/");
  const telephone = defined(site.phone);
  const email = defined(site.email);
  const address = defined(site.address);
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["Organization", "FurnitureStore"],
        "@id": `${url}#empresa`,
        name: site.name,
        slogan: site.tagline,
        description: site.description,
        url,
        logo: absoluteUrl(logoImage.src as `/${string}`),
        image: absoluteUrl(logoImage.src as `/${string}`),
        areaServed: { "@type": "Country", name: "Chile" },
        ...(telephone ? { telephone } : {}),
        ...(email ? { email } : {}),
        ...(address
          ? { address: { "@type": "PostalAddress", streetAddress: address, addressCountry: "CL" } }
          : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${url}#sitio`,
        name: site.name,
        url,
        inLanguage: "es-CL",
        publisher: { "@id": `${url}#empresa` },
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      // Escapa "<" para que ningún texto pueda cerrar la etiqueta <script>.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
