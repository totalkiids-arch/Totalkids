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
  detectBackground,
  featherMask,
  grow,
  LARGE_ZONE,
  magicWand,
  maskFromRgba,
  maskToRgba,
  parseHexColor,
  pointInPhoto,
  recolorLayer,
  without,
  workingSize,
  type MaskSize,
} from "../../domain/color-mask";
import { saveImageMaskAction } from "./admin-catalog-actions";

/** Color con que se resalta la zona mientras se marca (no es un color de venta). */
const HIGHLIGHT = "rgb(214 51 138 / 0.5)";
/** Velo sobre el fondo protegido, para que se vea qué no se puede marcar. */
const PROTECTED = "rgb(47 95 179 / 0.12)";
const UNDO_LIMIT = 20;
/** Suavizado del borde de la zona, en píxeles de trabajo (igual en la tienda). */
const FEATHER = 1;

type Tool = "varita" | "pincel";

export interface ZoneColor {
  label: string;
  hex: string;
}

interface Loaded {
  size: MaskSize;
  photo: HTMLCanvasElement;
  pixels: Uint8ClampedArray;
  /** Fondo casi blanco conectado a los bordes: lo que «Proteger fondo» no deja marcar. */
  background: Uint8Array;
}

/** Último clic de la varita, para rehacerlo al mover la tolerancia. */
interface LastWand {
  point: { x: number; y: number };
  add: boolean;
  /** La máscara antes del clic. */
  base: Uint8Array;
}

function canvas(size: MaskSize): HTMLCanvasElement {
  const element = document.createElement("canvas");
  element.width = size.width;
  element.height = size.height;
  return element;
}

/** Capa (canvas) de un solo color con la forma de `alpha`. */
function solidLayer(alpha: Uint8Array, size: MaskSize, color: string): HTMLCanvasElement {
  const layer = canvas(size);
  const ctx = layer.getContext("2d");
  if (!ctx) return layer;
  ctx.putImageData(new ImageData(maskToRgba(alpha), size.width, size.height), 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size.width, size.height);
  return layer;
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
 * pincel agrega o quita a mano. «Proteger fondo» (activado por defecto) impide
 * que cualquiera de los dos marque el fondo blanco. La vista previa muestra la
 * foto recoloreada con los colores de las variantes, igual que en la tienda. Se
 * guarda como PNG con el borde suavizado.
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
        description="Marca la parte del mueble que cambia de color (por ejemplo, la cubierta). El fondo blanco queda protegido. Funciona mejor si en la foto esa parte es blanca o gris clara."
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
  const ring = useRef<HTMLSpanElement>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mask, setMask] = useState<Uint8Array | null>(null);
  const [history, setHistory] = useState<Uint8Array[]>([]);
  const [tool, setTool] = useState<Tool>("varita");
  const [add, setAdd] = useState(true);
  const [protect, setProtect] = useState(true);
  const [tolerance, setTolerance] = useState(DEFAULT_TOLERANCE);
  const [brush, setBrush] = useState(18);
  const [preview, setPreview] = useState<string | null>(null);
  const [lastWand, setLastWand] = useState<LastWand | null>(null);
  const [confirmLarge, setConfirmLarge] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const stroke = useRef<{ last: { x: number; y: number }; mask: Uint8Array } | null>(null);

  const blocked = protect && loaded ? loaded.background : null;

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
        const background = detectBackground(pixels, size);
        let initial: Uint8Array = new Uint8Array(size.width * size.height);
        let savedOnBackground = false;
        if (image.maskSrc) {
          const saved = await loadImage(image.maskSrc);
          const layer = canvas(size).getContext("2d", { willReadFrequently: true });
          if (layer) {
            layer.drawImage(saved, 0, 0, size.width, size.height);
            initial = maskFromRgba(layer.getImageData(0, 0, size.width, size.height).data);
            // Zona guardada que toma parte del fondo (sin protección, a propósito o
            // de antes): se abre tal cual, sin protección, y se avisa.
            savedOnBackground = coverage(without(initial, background)) !== coverage(initial);
          }
        }
        if (cancelled) return;
        setLoaded({ size, photo, pixels, background });
        setMask(initial);
        if (savedOnBackground) {
          setProtect(false);
          setNotice(
            "La zona guardada incluye parte del fondo, así que «Proteger fondo» quedó desactivado. Actívalo para sacar el fondo de la zona.",
          );
        }
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "No se pudo cargar.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [image.src, image.maskSrc]);

  // Dibuja la foto con la zona resaltada, o recoloreada como en la tienda.
  const draw = useCallback(
    (current: Uint8Array, quick = false) => {
      const target = view.current;
      if (!loaded || !target) return;
      const { size, photo, pixels, background } = loaded;
      const ctx = target.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, size.width, size.height);
      ctx.drawImage(photo, 0, 0);
      // Durante un trazo del pincel solo se resalta (recolorear toda la foto en
      // cada movimiento haría ir el trazo con retraso); al soltar se recolorea.
      const rgb = preview && !quick ? parseHexColor(preview) : null;
      if (rgb) {
        const layer = canvas(size);
        layer
          .getContext("2d")
          ?.putImageData(
            new ImageData(
              recolorLayer(pixels, featherMask(current, size, FEATHER), rgb),
              size.width,
              size.height,
            ),
            0,
            0,
          );
        ctx.drawImage(layer, 0, 0);
        return;
      }
      if (protect) ctx.drawImage(solidLayer(background, size, PROTECTED), 0, 0);
      ctx.drawImage(solidLayer(current, size, HIGHLIGHT), 0, 0);
    },
    [loaded, preview, protect],
  );

  useEffect(() => {
    if (mask) draw(mask);
  }, [mask, draw]);

  function point(event: React.PointerEvent<HTMLCanvasElement>, clamp = false) {
    const { size } = loaded as Loaded;
    return pointInPhoto(
      event.currentTarget.getBoundingClientRect(),
      size,
      event.clientX,
      event.clientY,
      clamp,
    );
  }

  /** Mueve el aro del pincel bajo el puntero, con el tamaño real del trazo. */
  function moveRing(event: React.PointerEvent<HTMLCanvasElement>) {
    const element = ring.current;
    if (!element || !loaded) return;
    if (tool !== "pincel") {
      element.style.display = "none";
      return;
    }
    const canvasBox = event.currentTarget.getBoundingClientRect();
    const parentBox = event.currentTarget.parentElement?.getBoundingClientRect() ?? canvasBox;
    const scale = Math.min(
      canvasBox.width / loaded.size.width,
      canvasBox.height / loaded.size.height,
    );
    const diameter = brush * 2 * scale;
    element.style.display = "block";
    element.style.width = `${diameter}px`;
    element.style.height = `${diameter}px`;
    element.style.left = `${event.clientX - parentBox.left - diameter / 2}px`;
    element.style.top = `${event.clientY - parentBox.top - diameter / 2}px`;
  }

  function hideRing() {
    if (ring.current) ring.current.style.display = "none";
  }

  function commit(next: Uint8Array) {
    if (mask) setHistory((h) => [...h.slice(-(UNDO_LIMIT - 1)), mask]);
    setMask(next);
    setLastWand(null);
    setConfirmLarge(false);
    setError(null);
  }

  /** Zona de la varita desde `base`: la de color parecido, ensanchada 1 px, sin el fondo protegido. */
  function wandResult(
    base: Uint8Array,
    at: { x: number; y: number },
    adding: boolean,
    tol: number,
  ) {
    const { pixels, size } = loaded as Loaded;
    const region = grow(magicWand(pixels, size, at.x, at.y, tol, blocked), size, 1, blocked);
    return combine(base, region, adding);
  }

  function onPointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!loaded || !mask) return;
    const p = point(event);
    if (!p) return;
    if (tool === "varita") {
      commit(wandResult(mask, p, add, tolerance));
      setLastWand({ point: p, add, base: mask });
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    const working = mask.slice();
    brushStroke(working, loaded.size, p, p, brush, add, blocked);
    stroke.current = { last: p, mask: working };
    draw(working, true);
  }

  function onPointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    moveRing(event);
    const current = stroke.current;
    if (!current || !loaded) return;
    // Fuera de la foto el trazo sigue por el borde, sin saltos al volver a entrar.
    const p = point(event, true);
    if (!p) return;
    brushStroke(current.mask, loaded.size, current.last, p, brush, add, blocked);
    current.last = p;
    draw(current.mask, true);
  }

  function onPointerUp() {
    const current = stroke.current;
    stroke.current = null;
    if (current) commit(current.mask);
  }

  /** Al mover la tolerancia se rehace el último clic de la varita (vista previa en vivo). */
  function changeTolerance(next: number) {
    setTolerance(next);
    if (lastWand && loaded) {
      setMask(wandResult(lastWand.base, lastWand.point, lastWand.add, next));
      setConfirmLarge(false);
    }
  }

  function toggleProtect(next: boolean) {
    setProtect(next);
    setNotice(null);
    setLastWand(null);
    // Al volver a proteger, lo que se haya marcado del fondo sale de la zona.
    if (next && loaded && mask) {
      const cleaned = without(mask, loaded.background);
      if (coverage(cleaned) !== coverage(mask)) commit(cleaned);
    }
  }

  function undo() {
    setLastWand(null);
    setConfirmLarge(false);
    const previous = history.at(-1);
    if (!previous) return;
    setHistory(history.slice(0, -1));
    // Con «Proteger fondo» activo, deshacer tampoco devuelve fondo a la zona.
    setMask(blocked ? without(previous, blocked) : previous);
  }

  function send(withMask: boolean) {
    if (!loaded || !mask) return;
    // Lo que se guarda nunca incluye el fondo protegido.
    const zone = blocked ? without(mask, blocked) : mask;
    const share = coverage(zone);
    if (withMask && share === 0) {
      setError("Marca al menos una parte de la foto, o usa «Quitar zona».");
      return;
    }
    if (withMask && share > LARGE_ZONE && !confirmLarge) {
      setConfirmLarge(true);
      return;
    }
    setError(null);
    startTransition(async () => {
      const form = new FormData();
      form.set("productId", productId);
      form.set("imageId", image.id);
      if (withMask) {
        const out = canvas(loaded.size);
        // Se guarda con el borde suavizado: la tienda lo pinta sin dientes.
        out
          .getContext("2d")
          ?.putImageData(
            new ImageData(
              maskToRgba(featherMask(zone, loaded.size, FEATHER)),
              loaded.size.width,
              loaded.size.height,
            ),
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
  const percent = Math.round(share * 100);
  const chip = (active: boolean) =>
    `min-h-10 rounded-full px-4 text-sm font-extrabold ${active ? "bg-brand-navy text-white" : "border-2 border-chip-border bg-surface hover:border-brand-navy"}`;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="flex min-w-0 flex-col gap-2">
        <div className="relative mx-auto max-w-full overflow-hidden rounded-xl ring-1 ring-border">
          {/* Sin márgenes ni borde: la caja del canvas es la foto, y el puntero cae justo donde pinta. */}
          <canvas
            ref={view}
            width={loaded.size.width}
            height={loaded.size.height}
            role="img"
            aria-label={`${image.alt}. Zona de color marcada: ${percent} % de la foto.`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onPointerLeave={hideRing}
            className={`block h-auto max-h-[60dvh] w-auto max-w-full touch-none rounded-xl bg-background ${tool === "varita" ? "cursor-crosshair" : "cursor-none"}`}
          />
          <span
            ref={ring}
            aria-hidden
            className="pointer-events-none absolute hidden rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.6)]"
          />
        </div>
        <p className="text-[13px] text-text-secondary">
          {tool === "varita"
            ? `Haz clic sobre la parte que cambia de color: se ${add ? "agrega" : "quita"} toda la zona de color parecido.`
            : `Arrastra para ${add ? "pintar" : "borrar"} a mano los bordes que faltan o sobran.`}{" "}
          {protect ? "El fondo (velo azul) está protegido. " : ""}
          Marcado: {percent} % de la foto.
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
              Quitar (borrador)
            </button>
          </div>
        </fieldset>

        <label className="flex items-start gap-2 text-sm font-extrabold">
          <input
            type="checkbox"
            checked={protect}
            onChange={(e) => toggleProtect(e.currentTarget.checked)}
            className="mt-1 size-4"
          />
          <span className="flex flex-col">
            Proteger fondo
            <span className="text-[13px] font-normal text-text-secondary">
              La varita y el pincel no marcan el fondo blanco. Desactívalo solo si la parte que
              cambia de color es blanca y se confunde con el fondo.
            </span>
          </span>
        </label>

        {tool === "varita" ? (
          <label className="flex flex-col gap-1 text-sm font-extrabold">
            Tolerancia: {tolerance}
            <input
              type="range"
              min={5}
              max={120}
              value={tolerance}
              onChange={(e) => changeTolerance(Number(e.currentTarget.value))}
            />
            <span className="text-[13px] font-normal text-text-secondary">
              Más alta toma tonos más distintos (sombras); más baja, solo el color exacto. Al
              moverla se rehace tu último clic.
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

        {share > LARGE_ZONE ? (
          <p
            role={confirmLarge ? "alert" : undefined}
            className="text-[13px] font-bold text-brand-red"
          >
            Está marcado el {percent} % de la foto: ¿marcaste el fondo?
            {confirmLarge ? " Si de verdad es así, vuelve a pulsar «Guardar igual»." : ""}
          </p>
        ) : null}
        {notice ? <p className="text-[13px] font-bold text-text-secondary">{notice}</p> : null}
        {error ? (
          <p role="alert" className="text-sm font-bold text-brand-red">
            {error}
          </p>
        ) : null}

        <div className="mt-auto flex flex-wrap gap-2">
          <Button type="button" onClick={() => send(true)} disabled={pending}>
            {pending ? "Guardando…" : confirmLarge ? "Guardar igual" : "Guardar zona"}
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
