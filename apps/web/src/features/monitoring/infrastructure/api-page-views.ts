import "server-only";

import { postApiForm } from "@/shared/infrastructure/api-forms";
import { panelGet } from "@/shared/infrastructure/panel-api";

import type { PageViewRecorder, PageViewsReader } from "../application/ports";
import { toApiSearch } from "../domain/page-views";
import { toPageViewsReport } from "./page-views-api";

/** Vistas diarias en la API (solo Administrador). */
export const apiPageViewsReader: PageViewsReader = {
  async get(period) {
    return toPageViewsReport(
      await panelGet(`/admin/monitoring/page-views?${toApiSearch(period).toString()}`),
    );
  },
};

/** Registro de una vista en la API. Un conteo perdido no debe afectar al visitante. */
export const apiPageViewRecorder: PageViewRecorder = {
  async record(path) {
    try {
      await postApiForm("/page-views", { path }, { timeoutMs: 2000 });
    } catch {
      // API caída: la vista simplemente no se cuenta.
    }
  },
};
