import { ALLOW_ALL, parseRobots, type RobotsRules } from "./robots.js";

/**
 * Lector cuidadoso de los sitios del catálogo externo:
 *
 * - Respeta robots.txt (se lee una vez por sitio y por revisión).
 * - Espera al menos 3 segundos entre páginas de un mismo sitio.
 * - Se presenta con un nombre propio; no se hace pasar por un navegador.
 * - Solo https, sin iniciar sesión ni usar carrito o buscador.
 * - Si el sitio pide verificación anti-bots, niega el acceso o pide esperar,
 *   se detiene (SourceBlockedError) y no lo intenta saltar.
 */

export const USER_AGENT = "TotalKidsCatalogo/1.0";
const AGENT_NAME = "TotalKidsCatalogo";
const DEFAULT_DELAY_MS = 3_000;
const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_BYTES = 5_000_000;

/** El sitio no permite la lectura: robots.txt, 401/403/429 o verificación anti-bots. */
export class SourceBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SourceBlockedError";
  }
}

/** Falla de red, respuesta inesperada o página demasiado grande. */
export class SourceFetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SourceFetchError";
  }
}

export interface Fetcher {
  text(url: string): Promise<string>;
  json(url: string): Promise<unknown>;
}

export interface FetcherOptions {
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  delayMs?: number;
  timeoutMs?: number;
}

/** Dominio base para comparar redirecciones (clicinnova.cl ≈ www.clicinnova.cl). */
const siteOf = (hostname: string) => hostname.replace(/^www\./, "");

const DEFAULT_RETRY_MS = 30_000;
const MAX_RETRY_MS = 120_000;

/** Espera pedida por Retry-After (segundos), 30 s si no la indica; null si pide más de 2 minutos. */
export function retryAfterMs(header: string | null): number | null {
  if (header === null || header.trim() === "") return DEFAULT_RETRY_MS;
  const seconds = Number(header);
  const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(header) - Date.now();
  if (!Number.isFinite(ms)) return DEFAULT_RETRY_MS;
  if (ms > MAX_RETRY_MS) return null;
  return Math.max(ms, 1000);
}

/** Página de verificación anti-bots (Cloudflare y similares). */
const CHALLENGE = /cf-chl|challenge-platform|verifying your connection|attention required/i;

export function createPoliteFetcher(options: FetcherOptions = {}): Fetcher {
  const doFetch = options.fetch ?? fetch;
  const sleep = options.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const now = options.now ?? Date.now;
  const delayMs = options.delayMs ?? DEFAULT_DELAY_MS;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const lastRequest = new Map<string, number>();
  const robots = new Map<string, Promise<RobotsRules>>();

  async function request(url: URL): Promise<Response> {
    const site = siteOf(url.hostname);
    const previous = lastRequest.get(site);
    if (previous !== undefined) {
      const wait = previous + delayMs - now();
      if (wait > 0) await sleep(wait);
    }
    lastRequest.set(site, now());
    try {
      return await doFetch(url, {
        headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/json,*/*" },
        redirect: "follow",
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new SourceFetchError(`No se pudo conectar con ${url.hostname}`);
    }
  }

  async function body(response: Response): Promise<string> {
    const text = await response.text();
    if (text.length > MAX_BYTES) throw new SourceFetchError("La página es demasiado grande");
    return text;
  }

  function rulesFor(url: URL): Promise<RobotsRules> {
    const key = url.origin;
    let cached = robots.get(key);
    if (!cached) {
      cached = (async () => {
        const response = await request(new URL("/robots.txt", url));
        if (response.status === 401 || response.status === 403 || response.status === 429) {
          throw new SourceBlockedError(
            `${url.hostname} no permite leer su robots.txt (HTTP ${String(response.status)})`,
          );
        }
        if (response.status >= 400 && response.status < 500) return ALLOW_ALL;
        if (!response.ok) {
          throw new SourceFetchError(
            `robots.txt de ${url.hostname} respondió HTTP ${String(response.status)}`,
          );
        }
        const text = await body(response);
        if (CHALLENGE.test(text)) {
          throw new SourceBlockedError(`${url.hostname} pide verificación anti-bots`);
        }
        return parseRobots(text, AGENT_NAME);
      })();
      robots.set(key, cached);
    }
    return cached;
  }

  async function get(raw: string): Promise<string> {
    const url = new URL(raw);
    if (url.protocol !== "https:") throw new SourceFetchError("Solo se leen páginas https");
    const rules = await rulesFor(url);
    if (!rules.isAllowed(url.pathname + url.search)) {
      throw new SourceBlockedError(`robots.txt de ${url.hostname} no permite ${url.pathname}`);
    }
    let response = await request(url);
    // «Demasiadas solicitudes»: se espera lo que pide el sitio y se reintenta una
    // sola vez. Si vuelve a pasar, se detiene (abajo, como bloqueo).
    if (response.status === 429) {
      const wait = retryAfterMs(response.headers.get("retry-after"));
      if (wait !== null) {
        await sleep(wait);
        response = await request(url);
      }
    }
    const final = new URL(response.url || url.href);
    if (siteOf(final.hostname) !== siteOf(url.hostname)) {
      throw new SourceFetchError(`${url.hostname} redirigió a otro sitio`);
    }
    if (response.status === 401 || response.status === 403 || response.status === 429) {
      throw new SourceBlockedError(
        `${url.hostname} no permite la lectura (HTTP ${String(response.status)})`,
      );
    }
    if (!response.ok) {
      throw new SourceFetchError(
        `${url.hostname}${url.pathname} respondió HTTP ${String(response.status)}`,
      );
    }
    const text = await body(response);
    if (CHALLENGE.test(text.slice(0, 5_000))) {
      throw new SourceBlockedError(`${url.hostname} pide verificación anti-bots`);
    }
    return text;
  }

  return {
    text: get,
    async json(url) {
      const text = await get(url);
      try {
        return JSON.parse(text) as unknown;
      } catch {
        throw new SourceFetchError(`${new URL(url).hostname} no devolvió datos válidos`);
      }
    },
  };
}
