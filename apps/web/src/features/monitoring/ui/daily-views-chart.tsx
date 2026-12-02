"use client";

import { useId, useState, type CSSProperties, type KeyboardEvent } from "react";

import type { CountBucket, Grouping } from "../domain/page-views";
import { formatBucket, formatDay, formatViews } from "./format";

const UNIT: Record<Grouping, { one: string; many: string }> = {
  dia: { one: "día", many: "días" },
  semana: { one: "semana", many: "semanas" },
  mes: { one: "mes", many: "meses" },
};

/** Tope del eje "redondo" (1, 2 o 5 × 10ⁿ) para que las marcas se lean fácil. */
export function niceMax(value: number): number {
  if (value <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((m) => m * power >= value) ?? 10;
  return step * power;
}

/** El detalle se alinea hacia adentro cerca de los bordes, para no salirse del gráfico. */
function tooltipPosition(fraction: number): CSSProperties {
  const left = `${fraction * 100}%`;
  if (fraction < 0.3) return { left, transform: "translateX(-12px)" };
  if (fraction > 0.7) return { left, transform: "translateX(calc(-100% + 12px))" };
  return { left, transform: "translateX(-50%)" };
}

/**
 * Barras de vistas y visitas por día, semana o mes, en un solo eje (las dos son
 * conteos). Cada visita es también una vista, así que la barra de visitas
 * (roja, más angosta, con un anillo del fondo) va dentro de la de vistas
 * (azul). Leyenda arriba; el detalle de cada barra aparece al pasar el mouse
 * o con las flechas del teclado; la tabla de la pantalla tiene los mismos datos.
 */
export function ViewsChart({
  buckets: days,
  grouping,
}: {
  buckets: readonly CountBucket[];
  grouping: Grouping;
}) {
  const [active, setActive] = useState<number | null>(null);
  const tooltipId = useId();
  const max = niceMax(Math.max(0, ...days.map((d) => d.views)));
  const best = days.reduce((top, d, i) => (d.views > (days[top]?.views ?? 0) ? i : top), 0);
  const ticks = [max, max / 2, 0];
  // En escritorio ~6 fechas; en móvil solo la primera, la del medio y la última.
  const labelEvery = Math.max(1, Math.ceil(days.length / 6));
  const mid = Math.floor((days.length - 1) / 2 / labelEvery) * labelEvery;
  const current = active === null ? null : days[active];

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const last = days.length - 1;
    const moves: Record<string, number> = {
      ArrowRight: Math.min(last, (active ?? -1) + 1),
      ArrowLeft: Math.max(0, (active ?? last + 1) - 1),
      Home: 0,
      End: last,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
  }

  return (
    <div className="flex flex-col gap-2">
      <ul aria-label="Leyenda" className="ml-12 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-3 rounded-[3px] bg-brand-blue" />
          Vistas de página
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-3 rounded-[3px] bg-brand-red" />
          Visitas
        </li>
      </ul>
      <div className="flex gap-2">
        {/* Eje Y: marcas redondas, discretas */}
        <div
          aria-hidden
          className="flex h-56 w-10 shrink-0 flex-col justify-between text-right text-xs text-text-secondary tabular-nums"
        >
          {ticks.map((tick) => (
            <span key={tick} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">
              {formatViews(tick)}
            </span>
          ))}
        </div>

        <div
          role="img"
          tabIndex={0}
          aria-label={`Gráfico de vistas de página y visitas por ${UNIT[grouping].one}, del ${formatDay(days[0]?.from ?? "")} al ${formatDay(days.at(-1)?.to ?? "")}. Usa las flechas para recorrer los ${UNIT[grouping].many}; los datos también están en la tabla.`}
          aria-describedby={current ? tooltipId : undefined}
          onKeyDown={onKeyDown}
          onBlur={() => setActive(null)}
          onPointerLeave={() => setActive(null)}
          className="relative h-56 min-w-0 flex-1 rounded-md outline-offset-4"
        >
          {/* Rejilla recesiva */}
          {ticks.map((tick) => (
            <span
              key={tick}
              aria-hidden
              className="absolute inset-x-0 border-t border-border"
              style={{ bottom: `${(tick / max) * 100}%` }}
            />
          ))}

          {/* Barras: anchas como su período, con 2px de aire y punta redondeada de 4px */}
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {days.map((d, i) => {
              const height = d.views === 0 ? 0 : Math.max(1.5, (d.views / max) * 100);
              const visitsHeight = d.visits === 0 ? 0 : Math.max(1.5, (d.visits / max) * 100);
              return (
                <div
                  key={d.from}
                  onPointerEnter={() => setActive(i)}
                  className="relative flex h-full min-w-0 flex-1 items-end"
                >
                  {i === best && d.views > 0 ? (
                    <span
                      aria-hidden
                      className="absolute left-1/2 -translate-x-1/2 text-xs font-extrabold text-text-primary tabular-nums"
                      style={{ bottom: `calc(${height}% + 4px)` }}
                    >
                      {formatViews(d.views)}
                    </span>
                  ) : null}
                  <span
                    className={`block w-full rounded-t-[4px] transition-colors ${
                      active === i ? "bg-brand-blue-deep" : "bg-brand-blue"
                    }`}
                    style={{ height: `${height}%` }}
                  />
                  {visitsHeight > 0 ? (
                    <span
                      aria-hidden
                      className="absolute bottom-0 left-1/2 block w-1/2 min-w-[3px] -translate-x-1/2 rounded-t-[4px] bg-brand-red ring-2 ring-surface"
                      style={{ height: `${visitsHeight}%` }}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>

          {current && active !== null ? (
            <div
              id={tooltipId}
              role="tooltip"
              className="pointer-events-none absolute top-1 z-10 flex flex-col rounded-lg border border-border bg-surface px-3 py-2 text-sm whitespace-nowrap shadow-lg"
              style={tooltipPosition((active + 0.5) / days.length)}
            >
              <strong className="text-base tabular-nums">
                {formatViews(current.views)} {current.views === 1 ? "vista" : "vistas"}
              </strong>
              <span className="tabular-nums">
                {formatViews(current.visits)} {current.visits === 1 ? "visita" : "visitas"}
              </span>
              <span className="text-text-secondary">{formatBucket(current, grouping, true)}</span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Eje X: algunas fechas, sin amontonar */}
      <div aria-hidden className="ml-12 flex gap-[2px] text-xs text-text-secondary">
        {days.map((d, i) => (
          <span key={d.from} className="relative min-w-0 flex-1">
            {i % labelEvery === 0 || i === days.length - 1 ? (
              <span
                className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap ${
                  i === 0 || i === days.length - 1 || i === mid ? "" : "hidden sm:inline"
                }`}
              >
                {formatBucket(d, grouping)}
              </span>
            ) : null}
          </span>
        ))}
      </div>
    </div>
  );
}
