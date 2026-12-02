const SHORT = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", timeZone: "UTC" });
const LONG = new Intl.DateTimeFormat("es-CL", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-12-01" → "1 dic" (o "martes, 1 de diciembre de 2026"). Fecha sin hora: se lee en UTC. */
export function formatDay(day: string, long = false): string {
  if (!day) return "";
  const date = new Date(`${day}T00:00:00Z`);
  return (long ? LONG : SHORT).format(date).replace(".", "");
}

export function formatViews(value: number): string {
  return value.toLocaleString("es-CL", { maximumFractionDigits: 1 });
}

const MONTH_SHORT = new Intl.DateTimeFormat("es-CL", { month: "short", timeZone: "UTC" });
const MONTH_LONG = new Intl.DateTimeFormat("es-CL", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * Nombre de una barra: el día, la semana (por su lunes, o el primer día que
 * entra en el período) o el mes. `long` para el detalle y la tabla.
 */
export function formatBucket(
  bucket: { from: string; to: string; partial: boolean },
  grouping: "dia" | "semana" | "mes",
  long = false,
): string {
  if (grouping === "dia") return formatDay(bucket.from, long);
  if (grouping === "semana") {
    if (!long) return formatDay(bucket.from);
    const range = `Semana del ${formatDay(bucket.from)} al ${formatDay(bucket.to)} de ${bucket.to.slice(0, 4)}`;
    return bucket.partial ? `${range} (parcial)` : range;
  }
  const date = new Date(`${bucket.from}T00:00:00Z`);
  if (!long) {
    return `${MONTH_SHORT.format(date).replace(".", "")} ${bucket.from.slice(2, 4)}`;
  }
  const month = MONTH_LONG.format(date);
  const name = month.charAt(0).toUpperCase() + month.slice(1);
  return bucket.partial
    ? `${name} (parcial: del ${formatDay(bucket.from)} al ${formatDay(bucket.to)})`
    : name;
}
