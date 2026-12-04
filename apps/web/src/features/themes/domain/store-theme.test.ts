import { describe, expect, it } from "vitest";

import { campaignFor } from "./campaigns";
import { DEFAULT_STORE_THEME, isStoreThemeId, storeThemes } from "./store-theme";

describe("plantillas de tienda", () => {
  it("ofrece ocho plantillas intercambiables y una predeterminada", () => {
    expect(storeThemes).toHaveLength(8);
    expect(storeThemes.map((theme) => theme.id)).toContain(DEFAULT_STORE_THEME);
  });

  it("acepta únicamente los identificadores de plantilla disponibles", () => {
    expect(isStoreThemeId("navidad")).toBe(true);
    expect(isStoreThemeId("menta")).toBe(true);
    expect(isStoreThemeId("verano")).toBe(false);
    expect(isStoreThemeId(undefined)).toBe(false);
  });

  it("la menta, como la clásica, es solo de color: sin campaña", () => {
    expect(campaignFor("menta")).toBeNull();
    expect(campaignFor("clasica")).toBeNull();
    expect(campaignFor("primavera")?.id).toBe("primavera");
  });
});
