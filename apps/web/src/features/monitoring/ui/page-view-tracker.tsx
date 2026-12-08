"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { forgetVisit, startsVisit } from "../domain/visit";
import { recordPageViewAction } from "./page-view-actions";

/** Evita contar dos veces la misma página seguida (doble efecto en desarrollo, recargas del layout). */
const REPEAT_MS = 2_000;
let last: { path: string; at: number } | null = null;

const CATEGORY_PAGE = /^\/catalogo\/([^/]+)$/;

/**
 * La ruta que se cuenta; la consulta (búsqueda, filtros) no se envía. Una
 * categoría (`/catalogo/cunas`) se envía como `/catalogo?categoria=cunas`, la
 * forma con que la API la reconoce y la agrupa en «Categorías más vistas».
 */
export function trackedPath(pathname: string): string {
  const category = CATEGORY_PAGE.exec(pathname)?.[1];
  if (category) {
    let slug: string;
    try {
      slug = decodeURIComponent(category);
    } catch {
      return pathname;
    }
    return `/catalogo?${new URLSearchParams({ categoria: slug }).toString()}`;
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
  const path = trackedPath(usePathname());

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
  return <Tracker />;
}
