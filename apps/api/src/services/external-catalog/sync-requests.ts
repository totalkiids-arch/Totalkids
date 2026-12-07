import { randomUUID } from "node:crypto";

import { z } from "zod";

import type {
  ExternalSource,
  ExternalSyncRequestStatus,
  ExternalSyncStatus,
} from "../../generated/prisma/enums.js";
import { errors } from "../../lib/errors.js";
import type { Logger } from "../../lib/logger.js";
import type { PrismaClient } from "../../lib/prisma.js";
import { isUniqueViolation } from "../admin-catalog/common.js";
import { writeAudit, type Actor } from "../audit.js";
import { collectSource, type CollectOutcome } from "./collect.js";
import { createPoliteFetcher, type Fetcher } from "./fetcher.js";
import { EXTERNAL_SOURCES, SOURCE_INFO } from "./sources.js";
import { recordSyncFailure, syncSource } from "./sync.js";

/**
 * «Revisar ahora» del panel: el Administrador pide revisar un sitio (o todos) y
 * el worker lo hace en segundo plano, de a uno, con las mismas reglas de lectura
 * responsable que el comando `catalog:scrape` (robots.txt, 3 s entre páginas).
 * El resultado queda en external_sync_runs y el panel lo muestra como siempre.
 *
 * Para no cargar a los sitios, un sitio revisado hace poco espera antes de
 * poder pedirse de nuevo (SYNC_COOLDOWN_MS), y solo puede haber una revisión
 * pedida o en curso por sitio.
 */

const HOUR = 60 * 60 * 1000;

/** Espera desde la última revisión de un sitio, según cómo terminó. */
export const SYNC_COOLDOWN_MS: Record<ExternalSyncStatus, number> = {
  ok: 6 * HOUR,
  error: HOUR,
  // El sitio pidió bajar el ritmo o no permite la lectura: no insistir pronto.
  blocked: 6 * HOUR,
};

/** Una revisión «en curso» más vieja que esto es de un worker que murió. */
export const STALE_RUNNING_MS = 3 * HOUR;

export const SYNC_MESSAGES = {
  pending: (label: string) => `${label} ya está en cola o revisándose.`,
  recent: (label: string, wait: string) =>
    `${label} se revisó hace poco: podrás pedirlo de nuevo en ${wait}.`,
  none: "Todos los sitios están en cola o se revisaron hace poco.",
} as const;

export const externalSyncBody = z
  .object({ source: z.enum(EXTERNAL_SOURCES).optional() })
  .strict()
  .default({});

const ACTIVE: ExternalSyncRequestStatus[] = ["queued", "running"];

/** «25 min», «3 h». */
function waitLabel(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  return minutes < 60 ? `${String(minutes)} min` : `${String(Math.ceil(minutes / 60))} h`;
}

/** Desde cuándo se puede volver a pedir el sitio; null si ya se puede. */
export function availableAt(
  lastRun: { status: ExternalSyncStatus; finishedAt: Date } | null,
  now: Date,
): Date | null {
  if (!lastRun) return null;
  const at = new Date(lastRun.finishedAt.getTime() + SYNC_COOLDOWN_MS[lastRun.status]);
  return at > now ? at : null;
}

export interface SyncRequestOutcome {
  queued: ExternalSource[];
  skipped: { source: ExternalSource; reason: "pending" | "recent"; message: string }[];
}

type Db = Pick<PrismaClient, "externalSyncRequest" | "externalSyncRun" | "auditLog">;

/**
 * Encola la revisión de un sitio (o de todos, sin `source`). Con un sitio, si
 * no se puede, 409 con el motivo; con todos, se encolan los que se puedan y
 * 409 solo si no se pudo ninguno.
 */
export async function requestExternalSync(
  prisma: Db,
  source: ExternalSource | undefined,
  actor: Actor,
  requestId?: string,
  now = new Date(),
): Promise<SyncRequestOutcome> {
  const outcome: SyncRequestOutcome = { queued: [], skipped: [] };
  for (const s of source ? [source] : EXTERNAL_SOURCES) {
    const label = SOURCE_INFO[s].label;
    const skip = (reason: "pending" | "recent", message: string) =>
      outcome.skipped.push({ source: s, reason, message });

    if (
      await prisma.externalSyncRequest.findFirst({ where: { source: s, status: { in: ACTIVE } } })
    ) {
      skip("pending", SYNC_MESSAGES.pending(label));
      continue;
    }
    const last = await prisma.externalSyncRun.findFirst({
      where: { source: s },
      orderBy: { finishedAt: "desc" },
    });
    const wait = availableAt(last, now);
    if (wait) {
      skip("recent", SYNC_MESSAGES.recent(label, waitLabel(wait.getTime() - now.getTime())));
      continue;
    }
    try {
      await prisma.externalSyncRequest.create({
        data: { source: s, requestedAt: now, requestedBy: actor.actorUserId },
      });
      outcome.queued.push(s);
    } catch (err) {
      // Otro clic se adelantó (índice parcial: una activa por sitio).
      if (!isUniqueViolation(err)) throw err;
      skip("pending", SYNC_MESSAGES.pending(label));
    }
  }

  if (outcome.queued.length === 0) {
    throw errors.conflict(
      source ? (outcome.skipped[0]?.message ?? SYNC_MESSAGES.none) : SYNC_MESSAGES.none,
      {
        field: "source",
      },
    );
  }
  await writeAudit(
    prisma,
    actor,
    {
      action: "external_sync.requested",
      resourceType: "external_sync",
      resourceId: source ?? "all",
      details: {
        summary: `Revisión pedida: ${outcome.queued.map((s) => SOURCE_INFO[s].label).join(", ")}`,
        sources: outcome.queued,
      },
    },
    requestId,
  );
  return outcome;
}

/** Revisiones pedidas o en curso, por sitio (para el resumen del panel). */
export async function activeSyncRequests(
  prisma: Pick<PrismaClient, "externalSyncRequest">,
): Promise<Map<ExternalSource, { status: "queued" | "running"; requestedAt: Date }>> {
  const rows = await prisma.externalSyncRequest.findMany({
    where: { status: { in: ACTIVE } },
    orderBy: { requestedAt: "asc" },
  });
  return new Map(
    rows.map((r) => [
      r.source,
      { status: r.status === "running" ? "running" : "queued", requestedAt: r.requestedAt },
    ]),
  );
}

// ── Job del worker ───────────────────────────────────────────────────────────

export interface ExternalSyncJobDeps {
  prisma: PrismaClient;
  logger: Logger;
  config: { intervalMs: number };
  /** Lectura del sitio (inyectable en tests). */
  collect?: (source: ExternalSource, fetcher: Fetcher) => Promise<CollectOutcome>;
  now?: () => Date;
}

export interface ExternalSyncJobRun {
  /** Sitio revisado en esta vuelta; null si no había nada en cola. */
  source: ExternalSource | null;
  status?: "ok" | "error" | "blocked";
  /** Revisiones «en curso» de un worker caído que se dieron por fallidas. */
  released: number;
}

export interface ExternalSyncJob {
  runOnce(): Promise<ExternalSyncJobRun>;
  start(): void;
  stop(): Promise<void>;
}

export function createExternalSyncJob(deps: ExternalSyncJobDeps): ExternalSyncJob {
  const { prisma, logger, config } = deps;
  const collect = deps.collect ?? collectSource;
  const now = deps.now ?? (() => new Date());
  let current: string | null = null;

  async function releaseStale(): Promise<number> {
    const { count } = await prisma.externalSyncRequest.updateMany({
      where: { status: "running", startedAt: { lt: new Date(now().getTime() - STALE_RUNNING_MS) } },
      data: { status: "failed", finishedAt: now() },
    });
    return count;
  }

  async function claim(): Promise<{ id: string; source: ExternalSource } | null> {
    const rows = await prisma.$queryRaw<{ id: string; source: ExternalSource }[]>`
      UPDATE external_sync_requests r
      SET status = 'running', started_at = ${now()}
      WHERE r.id = (
        SELECT id FROM external_sync_requests
        WHERE status = 'queued'
        ORDER BY requested_at, id
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      )
      RETURNING r.id, r.source`;
    return rows[0] ?? null;
  }

  async function finish(id: string, status: "done" | "failed"): Promise<void> {
    await prisma.externalSyncRequest.updateMany({
      where: { id, status: "running" },
      data: { status, finishedAt: now() },
    });
  }

  async function runOnce(): Promise<ExternalSyncJobRun> {
    const released = await releaseStale();
    const claimed = await claim();
    if (!claimed) return { source: null, released };
    current = claimed.id;
    const { source } = claimed;
    const label = SOURCE_INFO[source].label;
    const startedAt = now();
    try {
      const outcome = await collect(source, createPoliteFetcher());
      let status: "ok" | "error" | "blocked";
      if (outcome.status === "ok") {
        const result = await syncSource(prisma, source, outcome.items, { startedAt, now: now() });
        status = result.status;
        logger.info({ source, ...result }, `Catálogo externo: ${label} revisado`);
      } else {
        await recordSyncFailure(prisma, source, outcome.status, outcome.error, {
          startedAt,
          now: now(),
        });
        status = outcome.status;
        logger.warn({ source, status }, `Catálogo externo: ${label} no se pudo revisar`);
      }
      await finish(claimed.id, "done");
      return { source, status, released };
    } catch (err) {
      await finish(claimed.id, "failed");
      throw err;
    } finally {
      current = null;
    }
  }

  // ── Bucle y apagado ────────────────────────────────────────────────────────

  const runId = randomUUID().slice(0, 8);
  let loop: Promise<void> | null = null;
  let stopping = false;
  let wake: (() => void) | null = null;

  const pause = (ms: number) =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, ms);
      wake = () => {
        clearTimeout(timer);
        resolve();
      };
    });

  return {
    runOnce,
    start() {
      if (loop) return;
      stopping = false;
      loop = (async () => {
        logger.info({ runId }, "Job del catálogo externo iniciado");
        while (!stopping) {
          let worked = false;
          try {
            worked = (await runOnce()).source !== null;
          } catch (error) {
            const name = error instanceof Error ? error.name : "Error";
            logger.error({ err: { name } }, "Error en la revisión del catálogo externo");
          }
          // Con más en cola sigue de inmediato (el fetcher ya espera entre páginas).
          if (!stopping && !worked) await pause(config.intervalMs);
        }
        logger.info({ runId }, "Job del catálogo externo detenido");
      })();
    },
    async stop() {
      stopping = true;
      wake?.();
      // Una revisión puede tardar minutos: no se espera. La que estaba en curso
      // vuelve a la cola y la retoma el próximo worker.
      const id = current;
      if (id) {
        await prisma.externalSyncRequest.updateMany({
          where: { id, status: "running" },
          data: { status: "queued", startedAt: null },
        });
        return;
      }
      await loop;
      loop = null;
    },
  };
}
