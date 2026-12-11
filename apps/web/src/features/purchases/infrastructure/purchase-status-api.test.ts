import { describe, expect, it } from "vitest";

import { PANEL_MESSAGES } from "@/shared/lib/panel-errors";

import { PURCHASES_OPEN } from "../domain/purchase-status";
import { toAdminStatus, toPublicStatus } from "./purchase-status-api";

describe("purchase-status-api", () => {
  it("lee el estado público", () => {
    expect(toPublicStatus({ enabled: false, message: "Volvemos el lunes." })).toEqual({
      enabled: false,
      message: "Volvemos el lunes.",
    });
  });

  it("en la tienda, una respuesta inesperada cuenta como compras habilitadas", () => {
    expect(toPublicStatus(null)).toEqual(PURCHASES_OPEN);
    expect(toPublicStatus({ enabled: "no" })).toEqual(PURCHASES_OPEN);
  });

  it("lee el estado del panel", () => {
    const body = {
      enabled: true,
      message: null,
      defaultMessage: "Pausadas.",
      updatedAt: "2026-12-11T12:00:00.000Z",
    };
    expect(toAdminStatus(body)).toEqual(body);
  });

  it("en el panel, una respuesta inesperada cuenta como API no disponible", () => {
    expect(() => toAdminStatus({ enabled: true })).toThrow(PANEL_MESSAGES.unavailable);
  });
});
