/**
 * Visita: la primera página que se muestra en una pestaña del navegador. Se
 * marca en sessionStorage, que es solo de esa pestaña, no se envía al servidor
 * y se borra al cerrarla. No es una cookie ni identifica a nadie: la marca es
 * siempre la misma ("1").
 */
export const VISIT_KEY = "tk-visita-contada";

/** ¿Esta página empieza una visita? La marca queda puesta para las siguientes. */
export function startsVisit(storage: Pick<Storage, "getItem" | "setItem"> | null): boolean {
  if (!storage) return false;
  try {
    if (storage.getItem(VISIT_KEY) !== null) return false;
    storage.setItem(VISIT_KEY, "1");
    return true;
  } catch {
    // Almacenamiento bloqueado (modo privado estricto): solo se cuenta la vista.
    return false;
  }
}

/** Si la visita no se pudo enviar, se quita la marca para contarla en la página siguiente. */
export function forgetVisit(storage: Pick<Storage, "removeItem"> | null): void {
  try {
    storage?.removeItem(VISIT_KEY);
  } catch {
    // Sin almacenamiento no hay marca que quitar.
  }
}
