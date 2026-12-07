"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Mientras haya una revisión en cola o en curso, recarga los datos de la
 * página cada 20 s para mostrar el resultado sin que el equipo tenga que
 * recargar. Sin JavaScript, basta con recargar a mano.
 */
export function RefreshWhilePending({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => router.refresh(), 20_000);
    return () => window.clearInterval(timer);
  }, [active, router]);
  return null;
}
