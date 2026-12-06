"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

import { Button } from "@/shared/ui/button";
import { Modal } from "@/shared/ui/modal";

import {
  brushStroke,
  combine,
  coverage,
  DEFAULT_TOLERANCE,
  grow,
  magicWand,
  maskFromRgba,
  maskToRgba,
  workingSize,
  type MaskSize,
} from "../../domain/color-mask";
import { saveImageMaskAction } from "./admin-catalog-actions";

/** Color con que se resalta la zona mientras se marca (no es un color de venta). */
const HIGHLIGHT = "rgb(214 51 138 / 0.5)";
const UNDO_LIMIT = 20;

type Tool = "varita" | "pincel";

export interface ZoneColor {
  label: string;
  hex: string;
}

interface Loaded {
  size: MaskSize;
  photo: HTMLCanvasElement;
  pixels: Uint8ClampedArray;
}

function canvas(size: MaskSize): HTMLCanvasElement {
  const element = document.createElement("canvas");
  element.width = size.width;
  element.height = size.height;
  return element;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    // Las fotos del panel se sirven por /uploads (mismo origen); las externas
    // solo se pueden leer si su servidor lo permite.
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo cargar la foto."));
    img.src = src;
  });
}

/**
 * Editor de la zona de color de una foto (panel, Administrador). La varita
 * selecciona de un clic la zona de color parecido (p. ej. toda la cubierta); el
 * pincel agrega o quita a mano. La vista previa muestra la foto pintada con los
 * colores de las variantes, igual que en la tienda. Se guarda como PNG.
 */
export function ColorZoneEditor({
  productId,
  image,
  colors,
}: {
  productId: string;
  image: { id: string; src: string; alt: string; maskSrc: string | null };
  colors: readonly ZoneColor[];
}) {
  const [open, setOpen] = useState(false);
  const marked = image.maskSrc !== null;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="min-h-10 rounded-full border-2 border-brand-navy bg-surface px-4 text-sm font-extrabold hover:bg-soft-yellow"
        >
          {marked ? "Editar zona de color" : "Marcar zona de color"}
        </button>
        <span className="text-[13px] text-text-secondary">
          {marked
            ? "La tienda pinta esta foto con el color elegido."
            : "Sin zona: la foto se muestra tal cual."}
        </span>
      </div>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        variant="wide"
        title="Zona de color"
        description="Marca la parte del mueble que cambia de color (por ejemplo, la cubierta). Funciona mejor si en la foto esa parte es blanca o gris clara."
      >
        <Editor productId={productId} image={image} colors={colors} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

function Editor({
  productId,
  image,
  colors,
  onDone,
}: {
  productId: string;
  image: { id: string; src: string; alt: string; maskSrc: string | null };
  colors: readonly ZoneColor[];
  onDone: () => void;
}) {
  const router = useRouter();
  const view = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mask, setMask] = useState<Uint8Array | null>(null);
  const [history, setHistory] = useState<Uint8Array[]>([]);
  const [tool, setTool] = useState<Tool>("varita");
  const [add, setAdd] = useState(true);
  const [tolerance, setTolerance] = useState(DEFAULT_TOLERANCE);
  const [brush, setBrush] = useState(18);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const stroke = useRef<{ last: { x: number; y: number }; mask: Uint8Array } | null>(null);

  // Carga la foto (y la zona ya guardada) al tamaño de trabajo.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const img = await loadImage(image.src);
        const size = workingSize(img.naturalWidth, img.naturalHeight);
        const photo = canvas(size);
        const ctx = photo.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw new Error("Tu navegador no permite editar imágenes.");
        ctx.drawImage(img, 0, 0, size.width, size.height);
        let pixels: Uint8ClampedArray;
        try {
          pixels = ctx.getImageData(0, 0, size.width, size.height).data;
        } catch {
          throw new Error(
            "Esta foto viene de otro sitio y no se puede marcar. Súbela de nuevo desde tu computador.",
          );
        }
        let initial: Uint8Array = new Uint8Array(size.width * size.height);
        if (image.maskSrc) {
          const saved = await loadImage(image.maskSrc);
          const layer = canvas(size).getContext("2d", { willReadFrequently: true });
          if (layer) {
            layer.drawImage(saved, 0, 0, size.width, size.height);
            initial = maskFromRgba(layer.getImageData(0, 0, size.width, size.height).data);
          }
        }
        if (cancelled) return;
        setLoaded({ size, photo, pixels });
        setMask(initial);
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "No se pudo cargar.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [image.src, image.maskSrc]);

  // Dibuja la foto con la zona resaltada o pintada con el color de vista previa.
  const draw = useCallback(
    (current: Uint8Array) => {
      const target = view.current;
      if (!loaded || !target) return;
      const { size, photo } = loaded;
      const ctx = target.getContext("2d");
      if (!ctx) return;
      const layer = canvas(size);
      const lctx = layer.getContext("2d");
      if (!lctx) return;
      lctx.putImageData(new ImageData(maskToRgba(current), size.width, size.height), 0, 0);
      lctx.globalCompositeOperation = "source-in";
      lctx.fillStyle = preview ?? HIGHLIGHT;
      lctx.fillRect(0, 0, size.width, size.height);

      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, size.width, size.height);
      ctx.drawImage(photo, 0, 0);
      ctx.globalCompositeOperation = preview ? "multiply" : "source-over";
      ctx.drawImage(layer, 0, 0);
      ctx.globalCompositeOperation = "source-over";
    },
    [loaded, preview],
  );

  useEffect(() => {
    if (mask) draw(mask);
  }, [mask, draw]);

  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const { size } = loaded as Loaded;
    return {
      x: ((event.clientX - rect.left) / rect.width) * size.width,
      y: ((event.clientY - rect.top) / rect.height) * size.height,
    };
  }

  function commit(next: Uint8Array) {
    if (mask) setHistory((h) => [...h.slice(-(UNDO_LIMIT - 1)), mask]);
    setMask(next);
    setError(null);
  }

  function onPointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!loaded || !mask) return;
    const p = point(event);
    if (tool === "varita") {
      const region = grow(magicWand(loaded.pixels, loaded.size, p.x, p.y, tolerance), loaded.size);
      commit(combine(mask, region, add));
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    const working = mask.slice();
    brushStroke(working, loaded.size, p, p, brush, add);
    stroke.current = { last: p, mask: working };
    draw(working);
  }

  function onPointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    const current = stroke.current;
    if (!current || !loaded) return;
    const p = point(event);
    brushStroke(current.mask, loaded.size, current.last, p, brush, add);
    current.last = p;
    draw(current.mask);
  }

  function onPointerUp() {
    const current = stroke.current;
    stroke.current = null;
    if (current) commit(current.mask);
  }

  function undo() {
    setHistory((h) => {
      const previous = h.at(-1);
      if (previous) setMask(previous);
      return h.slice(0, -1);
    });
  }

  function send(withMask: boolean) {
    if (!loaded || !mask) return;
    const share = coverage(mask);
    if (withMask && share === 0) {
      setError("Marca al menos una parte de la foto, o usa «Quitar zona».");
      return;
    }
    setError(null);
    startTransition(async () => {
      const form = new FormData();
      form.set("productId", productId);
      form.set("imageId", image.id);
      if (withMask) {
        const out = canvas(loaded.size);
        out
          .getContext("2d")
          ?.putImageData(
            new ImageData(maskToRgba(mask), loaded.size.width, loaded.size.height),
            0,
            0,
          );
        const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, "image/png"));
        if (!blob) {
          setError("No se pudo preparar la zona. Intenta de nuevo.");
          return;
        }
        form.set("mask", blob, "mascara.png");
      }
      const result = await saveImageMaskAction(form);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
      onDone();
    });
  }

  if (loadError) {
    return <p className="font-bold text-brand-red">{loadError}</p>;
  }
  if (!loaded || !mask) {
    return <p className="text-text-secondary">Cargando la foto…</p>;
  }

  const share = coverage(mask);
  const chip = (active: boolean) =>
    `min-h-10 rounded-full px-4 text-sm font-extrabold ${active ? "bg-brand-navy text-white" : "border-2 border-chip-border bg-surface hover:border-brand-navy"}`;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="flex min-w-0 flex-col gap-2">
        <canvas
          ref={view}
          width={loaded.size.width}
          height={loaded.size.height}
          role="img"
          aria-label={`${image.alt}. Zona de color marcada: ${Math.round(share * 100)} % de la foto.`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={`h-auto max-h-[60dvh] w-full touch-none rounded-xl border border-border bg-background object-contain ${tool === "varita" ? "cursor-crosshair" : "cursor-cell"}`}
        />
        <p className="text-[13px] text-text-secondary">
          {tool === "varita"
            ? `Haz clic sobre la parte que cambia de color: se ${add ? "agrega" : "quita"} toda la zona de color parecido.`
            : `Arrastra para ${add ? "pintar" : "borrar"} a mano los bordes que faltan o sobran.`}{" "}
          Marcado: {Math.round(share * 100)} % de la foto.
        </p>
      </div>

      <div className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-extrabold">Herramienta</legend>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={tool === "varita"}
              onClick={() => setTool("varita")}
              className={chip(tool === "varita")}
            >
              Varita mágica
            </button>
            <button
              type="button"
              aria-pressed={tool === "pincel"}
              onClick={() => setTool("pincel")}
              className={chip(tool === "pincel")}
            >
              Pincel
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={add}
              onClick={() => setAdd(true)}
              className={chip(add)}
            >
              Agregar
            </button>
            <button
              type="button"
              aria-pressed={!add}
              onClick={() => setAdd(false)}
              className={chip(!add)}
            >
              Quitar
            </button>
          </div>
        </fieldset>

        {tool === "varita" ? (
          <label className="flex flex-col gap-1 text-sm font-extrabold">
            Tolerancia: {tolerance}
            <input
              type="range"
              min={5}
              max={120}
              value={tolerance}
              onChange={(e) => setTolerance(Number(e.currentTarget.value))}
            />
            <span className="text-[13px] font-normal text-text-secondary">
              Más alta toma tonos más distintos (sombras); más baja, solo el color exacto.
            </span>
          </label>
        ) : (
          <label className="flex flex-col gap-1 text-sm font-extrabold">
            Tamaño del pincel: {brush}
            <input
              type="range"
              min={2}
              max={80}
              value={brush}
              onChange={(e) => setBrush(Number(e.currentTarget.value))}
            />
          </label>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={undo}
            disabled={history.length === 0}
            className={`${chip(false)} disabled:opacity-50`}
          >
            Deshacer
          </button>
          <button
            type="button"
            onClick={() => commit(new Uint8Array(mask.length))}
            disabled={share === 0}
            className={`${chip(false)} disabled:opacity-50`}
          >
            Limpiar
          </button>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-extrabold">Vista previa</legend>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={preview === null}
              onClick={() => setPreview(null)}
              className={chip(preview === null)}
            >
              Ver zona
            </button>
            {colors.map((color) => (
              <button
                key={color.hex + color.label}
                type="button"
                aria-pressed={preview === color.hex}
                onClick={() => setPreview(color.hex)}
                className={`${chip(preview === color.hex)} flex items-center gap-2`}
              >
                <span
                  aria-hidden
                  className="size-5 rounded-full border-2 border-chip-border"
                  style={{ backgroundColor: color.hex }}
                />
                {color.label}
              </button>
            ))}
          </div>
        </fieldset>

        {share > 0.85 ? (
          <p className="text-[13px] font-bold text-brand-red">
            Está marcada casi toda la foto: revisa que no se haya tomado el fondo.
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm font-bold text-brand-red">
            {error}
          </p>
        ) : null}

        <div className="mt-auto flex flex-wrap gap-2">
          <Button type="button" onClick={() => send(true)} disabled={pending}>
            {pending ? "Guardando…" : "Guardar zona"}
          </Button>
          {image.maskSrc ? (
            <Button type="button" variant="outline" onClick={() => send(false)} disabled={pending}>
              Quitar zona
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
