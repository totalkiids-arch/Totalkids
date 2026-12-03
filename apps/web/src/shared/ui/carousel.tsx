"use client";

import {
  createContext,
  useContext,
  useRef,
  useState,
  type FocusEvent,
  type ReactNode,
  type TouchEvent,
} from "react";

import { ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon } from "./icons";

export interface CarouselSlide {
  id: string;
  /** Nombre corto de la diapositiva para los puntos de navegación. */
  label: string;
  /** Clases del panel (normalmente el color de fondo). */
  className?: string;
  content: ReactNode;
}

interface CarouselProps {
  /** Nombre accesible del carrusel. */
  label: string;
  slides: readonly CarouselSlide[];
  /** Milisegundos por diapositiva en la rotación automática. */
  interval?: number;
  className?: string;
}

const SWIPE_THRESHOLD = 50;

/** Estado de la diapositiva que contiene al componente, para quien lo lea con useCarouselSlide. */
export interface CarouselSlideState {
  /** Es la diapositiva visible. */
  active: boolean;
  /** Es la visible o la que sigue: conviene ir cargando sus imágenes. */
  near: boolean;
}

const SlideContext = createContext<CarouselSlideState>({ active: true, near: true });

/**
 * Estado de la diapositiva donde está montado el componente. Fuera de un
 * carrusel, siempre activa y cercana. Sirve para diferir imágenes pesadas
 * (RNF-06): todas las diapositivas están apiladas en la misma celda, así que el
 * `loading="lazy"` del navegador las cargaría todas de entrada.
 */
export function useCarouselSlide(): CarouselSlideState {
  return useContext(SlideContext);
}

/**
 * La diapositiva `i` es la activa o la siguiente (con vuelta circular). La
 * anterior no cuenta: al abrir la página (activa la primera) sería la última, y
 * sus imágenes competirían con las de la primera, que es la del LCP.
 */
export function isNearSlide(i: number, index: number, count: number): boolean {
  if (count <= 0) return false;
  return (i - index + count) % count <= 1;
}

/** Los toques dentro de un diálogo (p. ej. una galería abierta desde una diapositiva) no mueven el carrusel. */
const fromDialog = (event: TouchEvent) =>
  event.target instanceof Element && event.target.closest("dialog") !== null;

/**
 * Carrusel accesible (patrón APG):
 * - Rota solo; se detiene al pasar el mouse, al enfocar un control o con el botón
 *   Pausar (WCAG 2.2.2). Con prefers-reduced-motion no rota ni anima.
 * - El avance lo marca la barra del punto activo: al terminar su animación se pasa
 *   a la siguiente, así pausar congela exactamente el tiempo restante.
 * - Las diapositivas se apilan en la misma celda: el alto lo fija la más alta y no
 *   hay saltos. Las ocultas quedan inert (sin foco ni lectura).
 * - Cada diapositiva publica su estado (activa / cercana) con useCarouselSlide.
 */
export function Carousel({ label, slides, interval = 7000, className = "" }: CarouselProps) {
  const [index, setIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const count = slides.length;
  const paused = userPaused || hovered || focused;
  const go = (next: number) => setIndex((next + count) % count);

  const onBlur = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
  };
  const onTouchStart = (event: TouchEvent) => {
    if (fromDialog(event)) return;
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (event: TouchEvent) => {
    const start = touchStartX.current;
    const end = event.changedTouches[0]?.clientX;
    touchStartX.current = null;
    if (start === null || end === undefined) return;
    const delta = end - start;
    if (Math.abs(delta) >= SWIPE_THRESHOLD) go(index + (delta < 0 ? 1 : -1));
  };

  return (
    <section
      aria-roledescription="carrusel"
      aria-label={label}
      className={`relative overflow-hidden ${className}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={onBlur}
    >
      <div
        aria-live={paused ? "polite" : "off"}
        className="grid"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {slides.map((slide, i) => {
          const active = i === index;
          return (
            <div
              key={slide.id}
              role="group"
              aria-roledescription="diapositiva"
              aria-label={`${i + 1} de ${count}: ${slide.label}`}
              aria-hidden={!active}
              inert={!active}
              className={`col-start-1 row-start-1 transition-[opacity,visibility] duration-700 motion-reduce:transition-none ${
                active ? "visible opacity-100" : "invisible opacity-0"
              } ${slide.className ?? ""}`}
            >
              <SlideContext.Provider value={{ active, near: isNearSlide(i, index, count) }}>
                {slide.content}
              </SlideContext.Provider>
            </div>
          );
        })}
      </div>

      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 px-6 pb-5 sm:px-12 sm:pb-8">
        <div className="flex items-center gap-1">
          {slides.map((slide, i) => {
            const active = i === index;
            return (
              <button
                key={slide.id}
                type="button"
                aria-label={`Ver diapositiva ${i + 1}: ${slide.label}`}
                aria-current={active ? "true" : undefined}
                onClick={() => go(i)}
                className="group grid h-6 min-w-6 cursor-pointer place-items-center rounded-full px-0.5"
              >
                <span
                  className={`relative block h-2.5 overflow-hidden rounded-full transition-[width] duration-300 ${
                    active
                      ? "w-9 bg-surface"
                      : "w-2.5 bg-brand-navy/25 group-hover:bg-brand-navy/50"
                  }`}
                >
                  {active ? (
                    <span
                      key={index}
                      aria-hidden
                      onAnimationEnd={() => go(index + 1)}
                      style={{
                        animationDuration: `${interval}ms`,
                        animationPlayState: paused ? "paused" : "running",
                      }}
                      className="absolute inset-0 origin-left rounded-full bg-brand-navy motion-safe:animate-progress motion-reduce:hidden"
                    />
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setUserPaused((value) => !value)}
            aria-label={userPaused ? "Reanudar carrusel" : "Pausar carrusel"}
            className={`${CONTROL} motion-reduce:hidden`}
          >
            {userPaused ? <PlayIcon size={16} /> : <PauseIcon size={16} />}
          </button>
          <button
            type="button"
            onClick={() => go(index - 1)}
            aria-label="Diapositiva anterior"
            className={CONTROL}
          >
            <ChevronLeftIcon size={20} />
          </button>
          <button
            type="button"
            onClick={() => go(index + 1)}
            aria-label="Diapositiva siguiente"
            className={CONTROL}
          >
            <ChevronRightIcon size={20} />
          </button>
        </div>
      </div>
    </section>
  );
}

const CONTROL =
  "grid size-11 cursor-pointer place-items-center rounded-full bg-surface text-text-primary " +
  "shadow-[0_4px_0_var(--color-ochre)] transition-transform motion-safe:active:translate-y-1 active:shadow-none";
