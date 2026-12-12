import { describe, expect, it } from "vitest";

import { parseAnalyticsConsent } from "./analytics-consent";

describe("parseAnalyticsConsent", () => {
  it("reconoce las dos respuestas", () => {
    expect(parseAnalyticsConsent("aceptado")).toBe("aceptado");
    expect(parseAnalyticsConsent("rechazado")).toBe("rechazado");
  });

  it("trata lo vacío o desconocido como sin respuesta", () => {
    expect(parseAnalyticsConsent(null)).toBeNull();
    expect(parseAnalyticsConsent("")).toBeNull();
    expect(parseAnalyticsConsent("true")).toBeNull();
  });
});
