import type { ExternalSource } from "../../generated/prisma/enums.js";
import type { Logger } from "../../lib/logger.js";
import type { PrismaClient } from "../../lib/prisma.js";
import type { Adapter } from "./adapters/types.js";
import { createPoliteFetcher, type Fetcher } from "./fetcher.js";
import { runAdapter } from "./runner.js";

/**
 * Revisión periódica del catálogo externo JUNJI en el worker: cada hora mira si
 * a algún sitio le toca (por defecto, una vez por semana) y solo lo revisa de
 * noche en Chile (2:00 a 5:59), uno tras otro. Una revisión que falla queda
 * registrada y se vuelve a intentar en la siguiente semana.
 */

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
/** Margen para no correr la hora cada semana: 7 días − 12 h. */
const SLACK_MS = 12 * HOUR_MS;
const QUIET_FROM = 2;
const QUIET_TO = 5;

const CHILE_HOUR = new Intl.DateTimeFormat("en-GB", {
  timeZone: "America/Santiago",
  hour: "2-digit",
  hourCycle: "h23",
});

/** ¿Es de noche en Chile (2:00 a 5:59)? Así la revisión no compite con las visitas. */
export function isQuietHour(now: Date): boolean {
  const hour = Number(CHILE_HOUR.format(now));
  return hour >= QUIET_FROM && hour <= QUIET_TO;
}

/** Sitios a los que les toca: nunca revisados o revisados hace más de `intervalDays`. Puro. */
export function dueSources(
  sources: readonly ExternalSource[],
  lastStarted: ReadonlyMap<ExternalSource, Date>,
  now: Date,
  intervalDays: number,
): ExternalSource[] {
  const limit = now.getTime() - intervalDays * DAY_MS + SLACK_MS;
  return sources.filter((s) => {
    const last = lastStarted.get(s);
    return !last || last.getTime() <= limit;
  });
}

export interface ExternalCatalogJob {
  /** Una vuelta: revisa los sitios a los que les toca (si es de noche). */
  runDue(): Promise<ExternalSource[]>;
  start(): void;
  /** Deja de programar y espera la revisión en curso. */
  stop(): Promise<void>;
}

export function createExternalCatalogJob(deps: {
  prisma: PrismaClient;
  logger: Logger;
  adapters: readonly Adapter[];
  intervalDays: number;
  now?: () => Date;
  fetcher?: () => Fetcher;
  checkEveryMs?: number;
}): ExternalCatalogJob {
  const now = deps.now ?? (() => new Date());
  const newFetcher = deps.fetcher ?? (() => createPoliteFetcher());
  const checkEveryMs = deps.checkEveryMs ?? HOUR_MS;
  let timer: NodeJS.Timeout | null = null;
  let running: Promise<unknown> | null = null;
  let stopping = false;

  async function runDue(): Promise<ExternalSource[]> {
    const at = now();
    if (!isQuietHour(at)) return [];
    const sources = deps.adapters.map((a) => a.source);
    const last = await deps.prisma.externalSyncRun.groupBy({
      by: ["source"],
      where: { source: { in: sources } },
      _max: { startedAt: true },
    });
    const lastStarted = new Map(
      last.flatMap((r) => (r._max.startedAt ? [[r.source, r._max.startedAt] as const] : [])),
    );
    const due = dueSources(sources, lastStarted, at, deps.intervalDays);
    // Un lector por vuelta: robots.txt se vuelve a leer en cada revisión.
    const fetcher = newFetcher();
    for (const adapter of deps.adapters) {
      if (stopping) break;
      if (!due.includes(adapter.source)) continue;
      await runAdapter(deps.prisma, adapter, fetcher, deps.logger);
    }
    return due;
  }

  function tick() {
    if (running || stopping) return;
    running = runDue()
      .catch((err: unknown) => {
        deps.logger.error({ err }, "Catálogo externo: no se pudo revisar los sitios");
      })
      .finally(() => {
        running = null;
      });
  }

  return {
    runDue,
    start() {
      tick();
      timer = setInterval(tick, checkEveryMs);
      timer.unref();
    },
    async stop() {
      stopping = true;
      if (timer) clearInterval(timer);
      await running;
    },
  };
}
