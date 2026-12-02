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
