import type { Route } from "next";
import Link from "next/link";

import { CellTitle, DataTable } from "@/shared/ui/admin/data-table";
import { InfoNote, LiveNotice } from "@/shared/ui/admin/notice";
import { AdminPageHeading } from "@/shared/ui/admin/page-heading";
import { AdminMuted, AdminPanel } from "@/shared/ui/admin/panel";
import { StatCard, StatGrid } from "@/shared/ui/admin/stat-card";
import { FilterBar } from "@/shared/ui/admin/filter-bar";
import { TextField } from "@/shared/ui/form";

import { activePreset, pageName, PERIOD_PRESETS, type PageViewsReport } from "../domain/page-views";
import { DailyViewsChart } from "./daily-views-chart";
import { formatDay, formatViews } from "./format";

const PRESET_LINK =
  "inline-flex min-h-11 items-center rounded-full border-2 px-4 text-sm font-extrabold";

/** Panel administrativo · Monitoreo: vistas diarias de la tienda. */
export function MonitoringScreen({
  report,
  error,
}: {
  report: PageViewsReport;
  error?: string | undefined;
}) {
  const preset = activePreset(report, report.today);
  const inPeriod = report.today >= report.from && report.today <= report.to;

  return (
    <>
      <AdminPageHeading
        title="Monitoreo"
        description="Vistas diarias de la tienda: cuántas páginas se mostraron cada día."
      />
      {error ? <LiveNotice message={error} tone="warning" /> : null}

      <nav aria-label="Períodos rápidos" className="mb-4 flex flex-wrap gap-2">
        {PERIOD_PRESETS.map((days) => (
          <Link
            key={days}
            href={`/admin/monitoreo?dias=${String(days)}` as Route}
            aria-current={preset === days ? "page" : undefined}
            className={`${PRESET_LINK} ${
              preset === days
                ? "border-brand-navy bg-brand-navy text-white"
                : "border-chip-border bg-surface hover:bg-cream"
            }`}
          >
            Últimos {days} días
          </Link>
        ))}
      </nav>

      <FilterBar label="Período del monitoreo" submitLabel="Ver período">
        <TextField
          label="Desde"
          name="desde"
          type="date"
          required
          defaultValue={report.from}
          className="w-44"
        />
        <TextField
          label="Hasta"
          name="hasta"
          type="date"
          required
          defaultValue={report.to}
          max={report.today}
          className="w-44"
        />
      </FilterBar>

      <StatGrid label="Indicadores del período">
        <StatCard
          label="Vistas del período"
          value={formatViews(report.total)}
          note={`Del ${formatDay(report.from)} al ${formatDay(report.to)}`}
        />
        <StatCard
          label="Promedio diario"
          value={formatViews(report.dailyAverage)}
          note={`${report.days.length} días`}
        />
        <StatCard
          label="Hoy"
          value={formatViews(report.todayViews)}
          note={inPeriod ? "Se actualiza con cada visita" : "Fuera del período elegido"}
        />
        <StatCard
          label="Día con más vistas"
          value={report.bestDay ? formatViews(report.bestDay.views) : "—"}
          note={report.bestDay ? formatDay(report.bestDay.day, true) : "Sin vistas en el período"}
        />
      </StatGrid>

      <AdminPanel
        title="Vistas por día"
        description="Suma de las páginas de la tienda mostradas cada día (hora de Chile)."
      >
        {report.total === 0 ? (
          <AdminMuted>
            Todavía no hay vistas en este período. Se cuentan desde que se publicó el Monitoreo.
          </AdminMuted>
        ) : (
          <DailyViewsChart days={report.days} />
        )}
        <details className="mt-4 rounded-lg border border-border px-4 py-3">
          <summary className="cursor-pointer text-sm font-extrabold">Ver la tabla por día</summary>
          <div className="mt-3 max-h-80 overflow-y-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Vistas por día</caption>
              <thead>
                <tr className="text-left text-text-secondary">
                  <th scope="col" className="py-1.5 font-extrabold">
                    Día
                  </th>
                  <th scope="col" className="py-1.5 text-right font-extrabold">
                    Vistas
                  </th>
                </tr>
              </thead>
              <tbody>
                {[...report.days].reverse().map((d) => (
                  <tr key={d.day} className="border-t border-border">
                    <td className="py-1.5">{formatDay(d.day, true)}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatViews(d.views)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </AdminPanel>

      <AdminPanel title="Páginas más vistas" flush>
        <DataTable
          caption="Páginas más vistas del período"
          columns={[
            { key: "page", label: "Página" },
            { key: "views", label: "Vistas", align: "end" },
            { key: "share", label: "Del total", align: "end" },
          ]}
          rows={report.topPages.map((page) => ({
            key: page.path,
            cells: {
              page: <CellTitle title={pageName(page.path)} meta={page.path} />,
              views: formatViews(page.views),
              share: `${formatViews(Math.round((page.views / Math.max(1, report.total)) * 1000) / 10)} %`,
            },
          }))}
          empty="Todavía no hay vistas en este período."
        />
      </AdminPanel>

      <InfoNote>
        Una vista es cada página de la tienda que se muestra, incluso si es la misma persona. No se
        guardan datos de quien visita (ni IP ni cookies) y no se cuentan el panel ni los buscadores.
      </InfoNote>
    </>
  );
}
