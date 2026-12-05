/**
 * Lectura de robots.txt (RFC 9309) para el catálogo externo: qué rutas permite
 * un sitio a nuestro lector. Se aplica el grupo de nuestro nombre si existe;
 * si no, el de «*». Gana la regla más específica (la más larga); con empate,
 * Allow. Admite los comodines `*` y `$`.
 */

interface Rule {
  allow: boolean;
  pattern: string;
}

interface Group {
  agents: string[];
  rules: Rule[];
}

export interface RobotsRules {
  isAllowed(path: string): boolean;
}

function parseGroups(text: string): Group[] {
  const groups: Group[] = [];
  let current: Group | null = null;
  let collectingAgents = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const match = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
    if (!match) continue;
    const field = (match[1] ?? "").toLowerCase();
    const value = (match[2] ?? "").trim();
    if (field === "user-agent") {
      // Varias líneas User-agent seguidas comparten las mismas reglas.
      if (!current || !collectingAgents) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      collectingAgents = true;
    } else if (field === "allow" || field === "disallow") {
      collectingAgents = false;
      // Disallow vacío no prohíbe nada.
      if (current && value !== "") current.rules.push({ allow: field === "allow", pattern: value });
    } else {
      collectingAgents = false;
    }
  }
  return groups;
}

function toRegExp(pattern: string): RegExp {
  const anchored = pattern.endsWith("$");
  const body = (anchored ? pattern.slice(0, -1) : pattern)
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${body}${anchored ? "$" : ""}`);
}

/** Reglas de un robots.txt para el agente dado (por su nombre, sin versión). */
export function parseRobots(text: string, agent: string): RobotsRules {
  const groups = parseGroups(text);
  const name = agent.toLowerCase();
  const own = groups.filter((g) => g.agents.some((a) => a !== "*" && name.includes(a)));
  const chosen = own.length > 0 ? own : groups.filter((g) => g.agents.includes("*"));
  const rules = chosen.flatMap((g) => g.rules).map((r) => ({ ...r, regex: toRegExp(r.pattern) }));
  return {
    isAllowed(path: string) {
      let best: { allow: boolean; length: number } | null = null;
      for (const rule of rules) {
        if (!rule.regex.test(path)) continue;
        const length = rule.pattern.length;
        if (!best || length > best.length || (length === best.length && rule.allow)) {
          best = { allow: rule.allow, length };
        }
      }
      return best?.allow ?? true;
    },
  };
}

/** Sin robots.txt (404 u otro 4xx que no sea de acceso): todo permitido. */
export const ALLOW_ALL: RobotsRules = { isAllowed: () => true };
