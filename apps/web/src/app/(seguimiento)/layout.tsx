import type { Metadata } from "next";
import type { ReactNode } from "react";

import { TitoAssistant, WhatsAppButton } from "@/features/assistant";
import { PageViewTracker } from "@/features/monitoring";
import { CartLink } from "@/features/cart";
import { listStoreCategories, SearchBox } from "@/features/catalog";
import {
  getStoreTheme,
  SeasonalGarland,
  SeasonalParticles,
  SeasonalRibbon,
} from "@/features/themes";
import { StoreShell } from "@/shared/ui/layout/store-shell";

// Consulta de pedidos: datos personales, no se indexan.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AccountLayout({ children }: { children: ReactNode }) {
  // Plantilla activa desde la API; la por defecto si no responde.
  const [theme, categories] = await Promise.all([getStoreTheme(), listStoreCategories()]);
  return (
    <StoreShell
      cartLink={<CartLink />}
      search={<SearchBox />}
      categories={categories}
      assistant={
        <>
          <TitoAssistant />
          <WhatsAppButton />
          <PageViewTracker />
        </>
      }
      seasonalBanner={<SeasonalRibbon theme={theme} />}
      seasonalDecor={{
        afterHeader: <SeasonalGarland theme={theme} />,
        beforeFooter: <SeasonalGarland theme={theme} placement="footer" />,
        overlay: <SeasonalParticles theme={theme} />,
      }}
      theme={theme}
    >
      {children}
    </StoreShell>
  );
}
