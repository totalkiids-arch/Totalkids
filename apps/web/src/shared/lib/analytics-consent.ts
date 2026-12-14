/**
 * Permiso del visitante para Google Analytics (Ley 21.719): se guarda solo en
 * este navegador. Sin respuesta, Analytics no se carga y se muestra el aviso.
 */
export type AnalyticsConsent = "aceptado" | "rechazado";

export const ANALYTICS_CONSENT_KEY = "tk-cookies-analitica";

/** Lo guardado en el navegador; cualquier otro valor cuenta como sin respuesta. */
export function parseAnalyticsConsent(value: string | null): AnalyticsConsent | null {
  return value === "aceptado" || value === "rechazado" ? value : null;
}

const listeners = new Set<() => void>();

export function readAnalyticsConsent(): AnalyticsConsent | null {
  try {
    return parseAnalyticsConsent(window.localStorage.getItem(ANALYTICS_CONSENT_KEY));
  } catch {
    return null;
  }
}

export function subscribeAnalyticsConsent(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Guarda la respuesta; null la borra para volver a preguntar. */
export function saveAnalyticsConsent(consent: AnalyticsConsent | null) {
  try {
    if (consent) window.localStorage.setItem(ANALYTICS_CONSENT_KEY, consent);
    else window.localStorage.removeItem(ANALYTICS_CONSENT_KEY);
  } catch {
    // Sin almacenamiento (modo privado estricto): se volverá a preguntar.
  }
  for (const listener of listeners) listener();
}
