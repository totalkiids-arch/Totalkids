import type { Route } from "next";
import Link from "next/link";

import { CellTitle, DataTable } from "@/shared/ui/admin/data-table";
import { InfoNote, LiveNotice } from "@/shared/ui/admin/notice";
import { AdminPageHeading } from "@/shared/ui/admin/page-heading";
import { AdminMuted, AdminPanel } from "@/shared/ui/admin/panel";
import { StatCard, StatGrid } from "@/shared/ui/admin/stat-card";
import { FilterBar } from "@/shared/ui/admin/filter-bar";
import { TextField } from "@/shared/ui/form";
import { formatPrice } from "@/shared/ui/format-price";

import {
  activePreset,
  groupDays,
  GROUPING_LABELS,
  GROUPINGS,
  pageName,
  PERIOD_PRESETS,
  reportsHref,
  visitStats,
  type Grouping,
  type PageViewsReport,
  type TopProductsReport,
} from "../domain/page-views";
import { ViewsChart } from "./daily-views-chart";
import { formatBucket, formatDay, formatViews } from "./format";

const PRESET_LINK =
  "inline-flex min-h-11 items-center rounded-full border-2 px-4 text-sm font-extrabold";
const presetClass = (current: boolean) =>
  `${PRESET_LINK} ${
    current
      ? "border-brand-navy bg-brand-navy text-white"
      : "border-chip-border bg-surface hover:bg-cream"
  }`;

const GROUPING_TITLES: Record<Grouping, string> = {
  dia: "Vistas y visitas por día",
  semana: "Vistas y visitas por semana",
  mes: "Vistas y visitas por mes",
};

const share = (part: number, total: number) =>
  `${formatViews(Math.round((part / Math.max(1, total)) * 1000) / 10)} %`;

/** Panel administrativo · Monitoreo: vistas y visitas de la tienda, y lo más comprado. */
export function MonitoringScreen({
  report,
  topProducts,
  grouping,
  error,
}: {
  report: PageViewsReport;
  topProducts: TopProductsReport | null;
  grouping: Grouping;
  error?: string | undefined;
}) {
  const preset = activePreset(report, report.today);
  const inPeriod = report.today >= report.from && report.today <= report.to;
  const visits = visitStats(report);
  const buckets = groupDays(report.days, grouping);
  // Los enlaces conservan el período y la agrupación elegidos.
  const withGrouping = (params: Record<string, string>, g: Grouping = grouping) =>
    `/admin/monitoreo?${new URLSearchParams(g === "dia" ? params : { ...params, agrupar: g }).toString()}`;
  const periodParams: Record<string, string> = preset
    ? { dias: String(preset) }
    : { desde: report.from, hasta: report.to };

  return (
    <>
      <AdminPageHeading
        title="Monitoreo"
        description="Cuánto se visita la tienda, qué se mira y qué se compra."
      />
      <dl className="mb-5 grid gap-1 rounded-lg border border-border bg-surface px-4 py-3 text-sm">
        <div>
          <dt className="inline font-extrabold">Vista de página: </dt>
          <dd className="inline">
            cada página de la tienda que se muestra. Si alguien ve 10 páginas, suma 10 vistas.
          </dd>
        </div>
        <div>
          <dt className="inline font-extrabold">Visita: </dt>
          <dd className="inline">
            cada vez que se abre la tienda en una pestaña nueva del navegador, vea las páginas que
            vea (recargar no suma). Es aproximado y no son personas: la misma persona en dos
            pestañas, o al volver otro día, suma otra visita.
          </dd>
        </div>
      </dl>
      {error ? <LiveNotice message={error} tone="warning" /> : null}

      <nav aria-label="Períodos rápidos" className="mb-4 flex flex-wrap gap-2">
        {PERIOD_PRESETS.map((days) => (
          <Link
            key={days}
            href={withGrouping({ dias: String(days) }) as Route}
            aria-current={preset === days ? "page" : undefined}
            className={presetClass(preset === days)}
          >
            Últimos {days} días
          </Link>
        ))}
      </nav>

      <FilterBar
        label="Período del monitoreo"
        submitLabel="Ver período"
        hidden={grouping === "dia" ? {} : { agrupar: grouping }}
      >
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

      <StatGrid label="Vistas de página del período">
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
          note={inPeriod ? "Se actualiza con cada vista" : "Fuera del período elegido"}
        />
        <StatCard
          label="Día con más vistas"
          value={report.bestDay ? formatViews(report.bestDay.views) : "—"}
          note={report.bestDay ? formatDay(report.bestDay.day, true) : "Sin vistas en el período"}
        />
      </StatGrid>

      <StatGrid label="Visitas del período">
        <StatCard
          label="Visitas del período"
          value={formatViews(report.totalVisits)}
          note={`Del ${formatDay(report.from)} al ${formatDay(report.to)}`}
        />
        <StatCard
          label="Visitas por día"
          value={formatViews(visits.dailyAverage)}
          note="Promedio del período"
        />
        <StatCard
          label="Visitas de hoy"
          value={formatViews(report.todayVisits)}
          note={inPeriod ? "Se actualiza con cada visita" : "Fuera del período elegido"}
        />
        <StatCard
          label="Día con más visitas"
          value={visits.bestDay ? formatViews(visits.bestDay.visits) : "—"}
          note={visits.bestDay ? formatDay(visits.bestDay.day, true) : "Sin visitas en el período"}
        />
      </StatGrid>

      <AdminPanel
        title={GROUPING_TITLES[grouping]}
        description="Semanas de lunes a domingo y meses completos, en hora de Chile. La primera y la última pueden quedar parciales si el período las corta."
      >
        <nav aria-label="Agrupar el gráfico" className="mb-4 flex flex-wrap gap-2">
          {GROUPINGS.map((g) => (
            <Link
              key={g}
              href={withGrouping(periodParams, g) as Route}
              aria-current={grouping === g ? "page" : undefined}
              className={presetClass(grouping === g)}
            >
              {GROUPING_LABELS[g]}
            </Link>
          ))}
        </nav>
        {report.total === 0 ? (
          <AdminMuted>
            Todavía no hay vistas en este período. Se cuentan desde que se publicó el Monitoreo.
          </AdminMuted>
        ) : (
          <ViewsChart buckets={buckets} grouping={grouping} />
        )}
        <details className="mt-4 rounded-lg border border-border px-4 py-3">
          <summary className="cursor-pointer text-sm font-extrabold">Ver la tabla</summary>
          <div className="mt-3 max-h-80 overflow-y-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">{GROUPING_TITLES[grouping]}</caption>
              <thead>
                <tr className="text-left text-text-secondary">
                  <th scope="col" className="py-1.5 font-extrabold">
                    {grouping === "dia" ? "Día" : grouping === "semana" ? "Semana" : "Mes"}
                  </th>
                  <th scope="col" className="py-1.5 text-right font-extrabold">
                    Vistas
                  </th>
                  <th scope="col" className="py-1.5 text-right font-extrabold">
                    Visitas
                  </th>
                </tr>
              </thead>
              <tbody>
                {[...buckets].reverse().map((b) => (
                  <tr key={b.from} className="border-t border-border">
                    <td className="py-1.5">{formatBucket(b, grouping, true)}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatViews(b.views)}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatViews(b.visits)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border font-extrabold">
                  <th scope="row" className="py-1.5 text-left">
                    Total del período
                  </th>
                  <td className="py-1.5 text-right tabular-nums">{formatViews(report.total)}</td>
                  <td className="py-1.5 text-right tabular-nums">
                    {formatViews(report.totalVisits)}
                  </td>
                </tr>
              </tfoot>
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
              page: <CellTitle title={pageName(page.path, page.name)} meta={page.path} />,
              views: formatViews(page.views),
              share: share(page.views, report.total),
            },
          }))}
          empty="Todavía no hay vistas en este período."
        />
      </AdminPanel>

      <AdminPanel
        title="Categorías más vistas"
        description="Ordenadas por la suma de las dos columnas. «Vistas del listado»: el catálogo filtrado por la categoría. «Vistas de sus productos»: las fichas de los productos cuya categoría principal es hoy esa (un producto suma en una sola categoría)."
        flush
      >
        <DataTable
          caption="Categorías más vistas del período"
          columns={[
            { key: "category", label: "Categoría" },
            { key: "list", label: "Vistas del listado", align: "end" },
            { key: "products", label: "Vistas de sus productos", align: "end" },
          ]}
          rows={report.topCategories.map((c) => ({
            key: c.slug,
            cells: {
              category: <CellTitle title={c.name} meta={c.slug} />,
              list: formatViews(c.listViews),
              products: formatViews(c.productViews),
            },
          }))}
          empty="Todavía no hay vistas de categorías en este período."
        />
      </AdminPanel>

      <AdminPanel
        title="Productos más comprados"
        description="Pedidos con cobro confirmado del período, por la fecha del cobro (hora de Chile), al precio de compra. Los reembolsos se informan en Reportes."
        flush
      >
        {topProducts ? (
          <DataTable
            caption="Productos más comprados del período"
            columns={[
              { key: "product", label: "Producto" },
              { key: "units", label: "Unidades", align: "end" },
              { key: "amount", label: "Monto", align: "end" },
            ]}
            rows={topProducts.products.map((p) => ({
              key: p.sku,
              cells: {
                product: <CellTitle title={p.name} meta={p.sku} />,
                units: formatViews(p.units),
                amount: formatPrice(p.amount),
              },
            }))}
            empty="No hay ventas confirmadas en este período."
          />
        ) : (
          <div className="px-5 py-4">
            <AdminMuted>
              No se pudieron cargar las ventas. Intenta de nuevo en un momento.
            </AdminMuted>
          </div>
        )}
        <p className="px-5 py-4 text-sm">
          <Link
            href={reportsHref(report) as Route}
            className="font-extrabold text-brand-blue underline underline-offset-2"
          >
            Ver el detalle en Reportes
          </Link>
        </p>
      </AdminPanel>

      <InfoNote>
        No se guardan datos de quien visita: ni IP ni cookies. Para no contar dos veces una visita,
        el navegador anota en la pestaña (sessionStorage) que ya se contó; esa marca es igual para
        todos, no sale del navegador y se borra al cerrar la pestaña. No se cuentan el panel ni los
        buscadores.
      </InfoNote>
    </>
  );
}
