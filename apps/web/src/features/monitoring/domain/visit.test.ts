import { describe, expect, it } from "vitest";

import { forgetVisit, startsVisit, VISIT_KEY } from "./visit";

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe("visita: primera página de la pestaña", () => {
  it("solo la primera página de la pestaña empieza una visita", () => {
    const tab = memoryStorage();
    expect(startsVisit(tab)).toBe(true);
    expect(startsVisit(tab)).toBe(false);
    expect(startsVisit(tab)).toBe(false);
    // Otra pestaña (otro sessionStorage) es otra visita.
    expect(startsVisit(memoryStorage())).toBe(true);
  });

  it("la marca es fija y no identifica a nadie", () => {
    const a = memoryStorage();
    const b = memoryStorage();
    startsVisit(a);
    startsVisit(b);
    expect([...a.data]).toEqual([[VISIT_KEY, "1"]]);
    expect([...a.data]).toEqual([...b.data]);
  });

  it("si la visita no se pudo enviar, la siguiente página la vuelve a intentar", () => {
    const tab = memoryStorage();
    expect(startsVisit(tab)).toBe(true);
    forgetVisit(tab);
    expect(startsVisit(tab)).toBe(true);
    expect(() => forgetVisit(null)).not.toThrow();
  });

  it("sin almacenamiento o bloqueado, solo se cuenta la vista", () => {
    expect(startsVisit(null)).toBe(false);
    const blocked = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(startsVisit(blocked)).toBe(false);
  });
});
