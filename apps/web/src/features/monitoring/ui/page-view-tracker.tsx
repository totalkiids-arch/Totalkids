"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { recordPageViewAction } from "./page-view-actions";

/** Evita contar dos veces la misma página seguida (doble efecto en desarrollo, recargas del layout). */
const REPEAT_MS = 2_000;
let last: { path: string; at: number } | null = null;

/**
 * Cuenta una vista por cada página de la tienda que se muestra (Monitoreo del
 * panel). No guarda nada en el navegador ni envía datos del visitante: solo la
 * ruta, que la API normaliza.
 */
export function PageViewTracker() {
  const pathname = usePathname();

  useEffect(() => {
    const now = Date.now();
    if (last && last.path === pathname && now - last.at < REPEAT_MS) return;
    last = { path: pathname, at: now };
    void recordPageViewAction(pathname).catch(() => {
      // Una vista no contada no debe molestar a quien navega.
    });
  }, [pathname]);

  return null;
}
