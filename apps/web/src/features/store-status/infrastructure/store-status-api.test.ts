import { describe, expect, it } from "vitest";

import { PANEL_MESSAGES } from "@/shared/lib/panel-errors";

import { toAdminPurchasesEnabled, toPublicPurchasesEnabled } from "./store-status-api";

describe("store-status-api", () => {
  it("lee si las compras están abiertas", () => {
    expect(toAdminPurchasesEnabled({ purchasesEnabled: false, updatedAt: null })).toBe(false);
    expect(toPublicPurchasesEnabled({ purchasesEnabled: false })).toBe(false);
    expect(toPublicPurchasesEnabled({ purchasesEnabled: true })).toBe(true);
  });

  it("en la tienda, una respuesta inesperada deja las compras abiertas", () => {
    expect(toPublicPurchasesEnabled(null)).toBe(true);
    expect(toPublicPurchasesEnabled({ purchasesEnabled: "no" })).toBe(true);
  });

  it("en el panel, una respuesta inesperada cuenta como API no disponible", () => {
    expect(() => toAdminPurchasesEnabled({})).toThrow(PANEL_MESSAGES.unavailable);
  });
});
