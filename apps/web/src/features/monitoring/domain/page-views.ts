/**
 * Monitoreo del panel: vistas y visitas de la tienda (suma por día de Chile).
 * Dominio puro: el período de la URL, los atajos, la agrupación por día,
 * semana o mes y los textos de la pantalla.
 *
 * - Vista de página: cada página de la tienda que se muestra.
 * - Visita: la primera página de cada pestaña del navegador. No son personas.
 */

export interface PageViewsReport {
  from: string;
  to: string;
  /** Hoy en Chile ("2026-12-01"). */
  today: string;
  total: number;
  dailyAverage: number;
  todayViews: number;
  totalVisits: number;
  todayVisits: number;
  bestDay: { day: string; views: number } | null;
  /** Todos los días del período, con 0 los que no tuvieron vistas ni visitas. */
  days: DayCount[];
  /** `name`: nombre actual del producto o la categoría, si todavía existe. */
  topPages: { path: string; views: number; name?: string | undefined }[];
  /** Listado de la categoría y, aparte, fichas de los productos de su categoría principal. */
  topCategories: { slug: string; name: string; listViews: number; productViews: number }[];
}

export interface DayCount {
  day: string;
  views: number;
  visits: number;
}

/** Productos más comprados del período (mismo criterio que Reportes). */
export interface TopProductsReport {
  from: string;
  to: string;
  products: { name: string; sku: string; units: number; amount: number }[];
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

// ── Agrupación del gráfico ───────────────────────────────────────────────────

export const GROUPINGS = ["dia", "semana", "mes"] as const;
export type Grouping = (typeof GROUPINGS)[number];

export const GROUPING_LABELS: Record<Grouping, string> = {
  dia: "Por día",
  semana: "Por semana",
  mes: "Por mes",
};

/** `?agrupar=dia|semana|mes`; cualquier otra cosa, por día. */
export function parseGrouping(params: Params): Grouping {
  const value = first(params.agrupar);
  return (GROUPINGS as readonly string[]).includes(value) ? (value as Grouping) : "dia";
}

/** Una barra del gráfico: un día, una semana (lunes a domingo) o un mes. */
export interface CountBucket {
  /** Primer día del período que cae en la barra. */
  from: string;
  /** Último día del período que cae en la barra. */
  to: string;
  views: number;
  visits: number;
  /** La semana o el mes queda cortado por el período elegido. */
  partial: boolean;
}

/** Lunes de la semana del día (fechas de Chile, sin hora: se leen en UTC). */
export function weekStart(day: string): string {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
}

function monthEnd(day: string): string {
  const [year = 0, month = 1] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
}

/**
 * Agrupa los días del período. Las semanas van de lunes a domingo y los meses
 * del 1 al último día; la primera y la última barra pueden quedar parciales.
 * Las visitas de una semana o un mes son la suma de las de cada día.
 */
export function groupDays(days: readonly DayCount[], grouping: Grouping): CountBucket[] {
  const buckets: (CountBucket & { start: string; end: string })[] = [];
  for (const d of days) {
    const start =
      grouping === "dia"
        ? d.day
        : grouping === "semana"
          ? weekStart(d.day)
          : `${d.day.slice(0, 7)}-01`;
    const end =
      grouping === "dia" ? d.day : grouping === "semana" ? addDays(start, 6) : monthEnd(d.day);
    const last = buckets.at(-1);
    if (last && last.start === start) {
      last.to = d.day;
      last.views += d.views;
      last.visits += d.visits;
    } else {
      buckets.push({
        start,
        end,
        from: d.day,
        to: d.day,
        views: d.views,
        visits: d.visits,
        partial: false,
      });
    }
  }
  return buckets.map(({ start, end, ...bucket }) => ({
    ...bucket,
    partial: bucket.from !== start || bucket.to !== end,
  }));
}

/** Indicadores de visitas del período (el promedio, con un decimal). */
export function visitStats(report: PageViewsReport): {
  dailyAverage: number;
  bestDay: { day: string; visits: number } | null;
} {
  const best = report.days.reduce<{ day: string; visits: number } | null>(
    (top, d) =>
      d.visits > 0 && (!top || d.visits > top.visits) ? { day: d.day, visits: d.visits } : top,
    null,
  );
  const length = Math.max(1, report.days.length);
  return { dailyAverage: Math.round((report.totalVisits / length) * 10) / 10, bestDay: best };
}

/** Enlace a Reportes con el mismo período (el detalle de las ventas). */
export function reportsHref(period: MonitoringPeriod): string {
  return `/admin/reportes?${new URLSearchParams({ desde: period.from, hasta: period.to }).toString()}`;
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

/**
 * Nombre legible de una página. Un producto o una categoría, con su nombre
 * actual si la API lo trae; si ya no existe, con el slug guardado.
 */
export function pageName(path: string, name?: string): string {
  const known = PAGE_NAMES[path];
  if (known) return known;
  if (path.startsWith("/producto/")) {
    return `Producto: ${name ?? path.slice("/producto/".length)}`;
  }
  if (path.startsWith("/categoria/")) {
    return `Categoría: ${name ?? path.slice("/categoria/".length)}`;
  }
  return path;
}
