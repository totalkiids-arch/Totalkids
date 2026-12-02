/**
 * Monitoreo del panel: vistas diarias de la tienda (suma por día de Chile).
 * Dominio puro: el período de la URL, los atajos y los textos de la pantalla.
 */

export interface PageViewsReport {
  from: string;
  to: string;
  /** Hoy en Chile ("2026-12-01"). */
  today: string;
  total: number;
  dailyAverage: number;
  todayViews: number;
  bestDay: { day: string; views: number } | null;
  /** Todos los días del período, con 0 los que no tuvieron vistas. */
  days: { day: string; views: number }[];
  topPages: { path: string; views: number }[];
}

export interface MonitoringPeriod {
  from: string;
  to: string;
}

/** Atajos de período: últimos N días hasta hoy. */
export const PERIOD_PRESETS = [7, 30, 90] as const;
export const DEFAULT_DAYS = 30;
const MAX_DAYS = 366;
const DAY_MS = 86_400_000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

type Params = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value)?.trim() ?? "";

function isRealDate(value: string): boolean {
  if (!DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

/** Los últimos `days` días hasta hoy. */
export function lastDays(days: number, today: string): MonitoringPeriod {
  return { from: addDays(today, -(days - 1)), to: today };
}

export type PeriodResult =
  { ok: true; period: MonitoringPeriod } | { ok: false; period: MonitoringPeriod; error: string };

/**
 * Período de la URL: `?dias=7|30|90`, o `?desde=&hasta=`. Sin nada, los
 * últimos 30 días. Si no es válido, los últimos 30 días con el error.
 */
export function parseMonitoringPeriod(params: Params, today: string): PeriodResult {
  const fallback = lastDays(DEFAULT_DAYS, today);
  const preset = Number(first(params.dias));
  if ((PERIOD_PRESETS as readonly number[]).includes(preset)) {
    return { ok: true, period: lastDays(preset, today) };
  }
  const from = first(params.desde);
  const to = first(params.hasta);
  if (!from && !to) return { ok: true, period: fallback };
  const period = { from: from || addDays(to || today, -(DEFAULT_DAYS - 1)), to: to || today };
  const fail = (error: string): PeriodResult => ({ ok: false, period: fallback, error });
  if (!isRealDate(period.from) || !isRealDate(period.to)) {
    return fail("Elige fechas válidas para el período.");
  }
  if (period.from > period.to)
    return fail("La fecha inicial debe ser anterior o igual a la final.");
  if (daysBetween(period.from, period.to) >= MAX_DAYS) {
    return fail("Elige un período de hasta un año.");
  }
  return { ok: true, period };
}

/** ¿El período es exactamente un atajo (los últimos N días hasta hoy)? */
export function activePreset(period: MonitoringPeriod, today: string): number | null {
  if (period.to !== today) return null;
  return PERIOD_PRESETS.find((days) => lastDays(days, today).from === period.from) ?? null;
}

/** Parámetros de GET /admin/monitoring/page-views. */
export function toApiSearch(period: MonitoringPeriod): URLSearchParams {
  return new URLSearchParams({ from: period.from, to: period.to });
}

/** Nombre legible de una página de la tienda. */
const PAGE_NAMES: Record<string, string> = {
  "/": "Portada",
  "/catalogo": "Catálogo",
  "/producto": "Producto (no encontrado)",
  "/carrito": "Carrito",
  "/checkout": "Datos de compra",
  "/checkout/pago": "Pago",
  "/checkout/resultado": "Resultado del pago",
  "/servicios": "Servicios",
  "/servicios/solicitar": "Solicitar servicio",
  "/suscripcion": "Newsletter",
  "/suscripcion/baja": "Baja del newsletter",
  "/politicas": "Políticas",
  "/seguimiento": "Seguimiento de pedido",
};

export function pageName(path: string): string {
  const known = PAGE_NAMES[path];
  if (known) return known;
  if (path.startsWith("/producto/")) return `Producto: ${path.slice("/producto/".length)}`;
  return path;
}
