"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";

import { forgetVisit, startsVisit } from "../domain/visit";
import { recordPageViewAction } from "./page-view-actions";

/** Evita contar dos veces la misma página seguida (doble efecto en desarrollo, recargas del layout). */
const REPEAT_MS = 2_000;
let last: { path: string; at: number } | null = null;

/** La ruta que se cuenta: el catálogo lleva su categoría; el resto de la consulta no se envía. */
export function trackedPath(pathname: string, category: string | null): string {
  if (pathname === "/catalogo" && category) {
    return `/catalogo?${new URLSearchParams({ categoria: category }).toString()}`;
  }
  return pathname;
}

function sessionStore(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function Tracker() {
  const pathname = usePathname();
  const category = useSearchParams().get("categoria");
  const path = trackedPath(pathname, category);

  useEffect(() => {
    const now = Date.now();
    if (last && last.path === path && now - last.at < REPEAT_MS) return;
    last = { path, at: now };
    const visit = startsVisit(sessionStore());
    void recordPageViewAction(path, visit).catch(() => {
      // Una vista no contada no debe molestar a quien navega; la visita se intenta otra vez.
      if (visit) forgetVisit(sessionStore());
    });
  }, [path]);

  return null;
}

/**
 * Cuenta una vista por cada página de la tienda que se muestra (Monitoreo del
 * panel) y una visita por la primera de cada pestaña. No usa cookies ni envía
 * datos del visitante: solo la ruta (con la categoría del catálogo, si hay),
 * que la API normaliza. Para no contar dos veces la visita, deja en
 * sessionStorage una marca fija que no identifica a nadie y se borra al cerrar
 * la pestaña.
 */
export function PageViewTracker() {
  // useSearchParams exige un Suspense: así no fuerza a renderizar toda la página en el cliente.
  return (
    <Suspense fallback={null}>
      <Tracker />
    </Suspense>
  );
}
