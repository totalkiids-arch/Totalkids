"use client";

import { useEffect, useState } from "react";

import { featherMask, parseHexColor, recolorLayer, type MaskSize } from "@/shared/lib/recolor";

/** Lado mayor con que se recolorea (la máscara se guarda a lo más con este tamaño). */
const MAX_SIDE = 1200;
/** Capas recoloreadas (foto + zona + color) que se guardan: son PNG chicos en blob:. */
const MAX_LAYERS = 24;
/** Fotos decodificadas (≈ 5 MB cada una a 1200 px): solo las últimas, para cambiar de color rápido. */
const MAX_SOURCES = 2;

interface Source {
  size: MaskSize;
  pixels: Uint8ClampedArray;
  alpha: Uint8Array;
}

// Cachés de módulo: la foto principal y su miniatura comparten el resultado, y
// volver a un color ya visto es instantáneo.
const sources = new Map<string, Promise<Source | null>>();
const tinted = new Map<string, Promise<string | null>>();

/**
 * Caché LRU de promesas: un acierto pasa al final; al pasar de `max` sale la
 * menos usada (y se libera su blob:). Un resultado null (falló la carga) no se
 * guarda, para reintentar la próxima vez.
 */
function remember<T>(
  cache: Map<string, Promise<T | null>>,
  key: string,
  max: number,
  make: () => Promise<T | null>,
): Promise<T | null> {
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const made = make();
  cache.set(key, made);
  void made.then((value) => {
    if (value === null && cache.get(key) === made) cache.delete(key);
  });
  while (cache.size > max) {
    const [oldest, old] = cache.entries().next().value as [string, Promise<T | null>];
    cache.delete(oldest);
    void old.then((value) => {
      if (typeof value === "string") URL.revokeObjectURL(value);
    });
  }
  return made;
}

/** Espera a que el navegador esté libre: el recoloreado no compite con la carga de la ficha. */
function idle(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(() => resolve(), { timeout: 1000 });
    } else {
      setTimeout(resolve, 50);
    }
  });
}

/** Descarga y decodifica fuera del hilo principal (createImageBitmap). */
async function bitmap(url: string): Promise<ImageBitmap> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return createImageBitmap(await response.blob());
}

function pixelsOf(image: CanvasImageSource, size: MaskSize): Uint8ClampedArray {
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Sin canvas");
  ctx.drawImage(image, 0, 0, size.width, size.height);
  return ctx.getImageData(0, 0, size.width, size.height).data;
}

function loadSource(src: string, maskSrc: string): Promise<Source | null> {
  return remember(sources, `${src}\n${maskSrc}`, MAX_SOURCES, async () => {
    const bitmaps: ImageBitmap[] = [];
    try {
      await idle();
      const [photo, mask] = await Promise.all([bitmap(src), bitmap(maskSrc)]);
      bitmaps.push(photo, mask);
      // La máscara tiene la proporción de la foto: se trabaja a su tamaño (≤ 1200 px).
      const scale = Math.min(1, MAX_SIDE / Math.max(mask.width, mask.height, 1));
      const size = {
        width: Math.max(1, Math.round(mask.width * scale)),
        height: Math.max(1, Math.round(mask.height * scale)),
      };
      const pixels = pixelsOf(photo, size);
      await idle();
      const maskPixels = pixelsOf(mask, size);
      const opacity = new Uint8Array(size.width * size.height);
      for (let i = 0; i < opacity.length; i += 1) opacity[i] = maskPixels[i * 4 + 3] ?? 0;
      await idle();
      // Suaviza el borde también aquí: las zonas guardadas antes venían sin suavizar.
      return { size, pixels, alpha: featherMask(opacity, size, 1) };
    } catch {
      // Foto de otro sitio sin permiso para leerla, o no se pudo cargar: se muestra tal cual.
      return null;
    } finally {
      for (const b of bitmaps) b.close();
    }
  });
}

/** URL (blob:) de la capa recoloreada para foto + zona + color; null si no se puede. */
function tintedLayer(src: string, maskSrc: string, color: string): Promise<string | null> {
  return remember(tinted, `${src}\n${maskSrc}\n${color}`, MAX_LAYERS, async () => {
    const rgb = parseHexColor(color);
    const source = rgb ? await loadSource(src, maskSrc) : null;
    if (!rgb || !source) return null;
    await idle();
    const { size } = source;
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.putImageData(
      new ImageData(recolorLayer(source.pixels, source.alpha, rgb), size.width, size.height),
      0,
      0,
    );
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    return blob ? URL.createObjectURL(blob) : null;
  });
}

/**
 * Capa que pinta la zona marcada de una foto con el color elegido, encima de la
 * foto (que se carga y se ve normal mientras tanto). El cálculo se hace después
 * de cargar, por pasos, cuando el navegador está libre, y queda en caché. Si no
 * se puede (foto de otro sitio, color no reconocido) no se dibuja nada.
 * `onPainted` avisa si la capa quedó a la vista (true) o no se pudo (false).
 */
export function TintOverlay({
  src,
  maskSrc,
  color,
  onPainted,
}: {
  src: string;
  maskSrc: string;
  color: string;
  onPainted?: (painted: boolean) => void;
}) {
  const base = `${src}\n${maskSrc}`;
  const [layer, setLayer] = useState<{ base: string; url: string } | null>(null);
  const [visible, setVisible] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void tintedLayer(src, maskSrc, color).then((url) => {
      if (cancelled) return;
      setLayer(url ? { base: `${src}\n${maskSrc}`, url } : null);
      if (!url) onPainted?.(false);
    });
    return () => {
      cancelled = true;
    };
    // onPainted no cambia lo que se calcula: no relanza el efecto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, maskSrc, color]);

  // Solo la capa de esta foto: al cambiar de foto no queda la de la anterior encima.
  if (!layer || layer.base !== base) return null;
  return (
    /* eslint-disable-next-line @next/next/no-img-element -- capa generada en el navegador (blob:), no optimizable */
    <img
      src={layer.url}
      alt=""
      aria-hidden
      onLoad={() => {
        setVisible(base);
        onPainted?.(true);
      }}
      className={`pointer-events-none absolute inset-0 size-full object-contain motion-safe:transition-opacity motion-safe:duration-300 ${visible === base ? "opacity-100" : "opacity-0"}`}
    />
  );
}
