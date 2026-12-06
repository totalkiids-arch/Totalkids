import type { Route } from "next";
import Link from "next/link";

import { formatChileDateTime } from "@/shared/lib/chile-time";
import { CellTitle, DataTable, TEXT_ACTION } from "@/shared/ui/admin/data-table";
import { FilterBar } from "@/shared/ui/admin/filter-bar";
import { InfoNote, LiveNotice } from "@/shared/ui/admin/notice";
import { AdminPageHeading } from "@/shared/ui/admin/page-heading";
import { PaginationNav } from "@/shared/ui/admin/pagination-nav";
import { AdminMuted, AdminPanel } from "@/shared/ui/admin/panel";
import { StatCard, StatGrid } from "@/shared/ui/admin/stat-card";
import { StatusBadge, type StatusTone } from "@/shared/ui/admin/status-badge";
import { formatPrice } from "@/shared/ui/format-price";
import { SelectField, TextField } from "@/shared/ui/form";

import { externalCatalog } from "../container";
import {
  ACTION_LABEL,
  canDraft,
  parseExternalQuery,
  QUERY_MAX,
  STATUS_FILTERS,
  STATUS_LABEL,
  statusActions,
  toExternalSearch,
  type ExternalPage,
  type ExternalProduct,
  type ExternalQuery,
  type ExternalStatus,
  type SourceSummary,
} from "../domain/external-product";
import { draftFromExternalAction, setExternalStatusAction } from "./external-catalog-actions";

type Params = Record<string, string | string[] | undefined>;

const NOTICES: Record<string, { message: string; tone: "success" | "warning" }> = {
  revisado: { message: "Mueble marcado como revisado.", tone: "success" },
  descartado: {
    message: "Mueble descartado: no volverá a aparecer como nuevo.",
    tone: "success",
  },
  nuevo: { message: "El mueble volvió a «Nuevo».", tone: "success" },
  "sin-cambios": {
    message: "El mueble ya tenía ese estado o ya está en tu catálogo.",
    tone: "warning",
  },
  "ya-en-catalogo": {
    message: "Ese mueble ya está en tu catálogo: edítalo desde Productos.",
    tone: "warning",
  },
  "sin-categoria": {
    message: "Activa la categoría «Línea JUNJI» en Categorías para pasar muebles a tu catálogo.",
    tone: "warning",
  },
  "no-existe": { message: "Ese mueble ya no existe en el catálogo externo.", tone: "warning" },
  "sin-permiso": {
    message: "Solo el Administrador gestiona el catálogo externo.",
    tone: "warning",
  },
  ilegible: { message: "No pudimos leer el formulario. Recarga la página.", tone: "warning" },
  error: {
    message: "No pudimos completar el cambio. Revisa tu sesión o intenta de nuevo en unos minutos.",
    tone: "warning",
  },
};

const STATUS_TONE: Record<ExternalStatus, StatusTone> = {
  new: "blue",
  reviewed: "neutral",
  imported: "green",
  discarded: "neutral",
  gone: "yellow",
};

const SYNC_TONE: Record<"ok" | "error" | "blocked", StatusTone> = {
  ok: "green",
  error: "red",
  blocked: "yellow",
};

const price = (amount: number | null) => (amount === null ? "A cotizar" : formatPrice(amount));

/**
 * Panel administrativo · Catálogo externo Línea JUNJI. Solo Administrador: la
 * página la envuelve en AdminSectionGate. Referencia interna: nada de esto se
 * ve en la tienda.
 */
export async function ExternalCatalogScreen({ searchParams = {} }: { searchParams?: Params }) {
  const query = parseExternalQuery(searchParams);
  const result = await externalCatalog.list(query);
  return (
    <ExternalCatalogView
      query={query}
      result={result}
      aviso={typeof searchParams.aviso === "string" ? searchParams.aviso : ""}
    />
  );
}

/** La pantalla con los datos ya cargados. */
export function ExternalCatalogView({
  query,
  result,
  aviso,
}: {
  query: ExternalQuery;
  result: ExternalPage;
  aviso: string;
}) {
  const current = toExternalSearch(query);
  const filtered = toExternalSearch({ ...query, page: 1 }) !== "";
  const notice = NOTICES[aviso];

  return (
    <>
      <AdminPageHeading
        title="Catálogo externo JUNJI"
        description="Muebles JUNJI de otros fabricantes, como referencia para tu catálogo."
      />
      {notice ? <LiveNotice message={notice.message} tone={notice.tone} /> : null}

      <InfoNote>
        Es solo referencia interna: nada de esta lista se ve en la tienda. Las fotos y textos son de
        cada fabricante; «Pasar a mi catálogo» crea un borrador con el nombre, las medidas y el
        precio sugerido, y tú agregas fotos y descripción propias antes de publicarlo.
      </InfoNote>

      <SourcesPanel sources={result.sources} />

      <StatGrid label="Muebles por estado">
        <StatCard label="Nuevos" value={result.counts.new} note="Sin revisar" />
        <StatCard label="Revisados" value={result.counts.reviewed} />
        <StatCard
          label="En tu catálogo"
          value={result.counts.imported}
          note="Pasados como borrador"
        />
        <StatCard
          label="Ya no están en el sitio"
          value={result.counts.gone}
          note={`${String(result.counts.discarded)} descartados`}
        />
      </StatGrid>

      <FilterBar label="Filtrar muebles">
        <TextField
          label="Buscar"
          name="q"
          type="search"
          defaultValue={query.q}
          maxLength={QUERY_MAX}
          placeholder="Nombre o SKU"
          className="min-w-0 flex-1 basis-56 sm:max-w-90"
        />
        <SelectField
          label="Empresa"
          name="empresa"
          defaultValue={query.source ?? ""}
          options={[
            { value: "", label: "Todas" },
            ...result.sources.map((s) => ({ value: s.source, label: s.label })),
          ]}
        />
        <SelectField
          label="Estado"
          name="estado"
          defaultValue={query.filter ?? ""}
          options={[
            { value: "", label: "Todos" },
            ...Object.entries(STATUS_FILTERS).map(([value, status]) => ({
              value,
              label: STATUS_LABEL[status],
            })),
          ]}
        />
      </FilterBar>

      <AdminPanel flush>
        <DataTable
          caption="Muebles del catálogo externo"
          columns={[
            { key: "photo", label: "Foto" },
            { key: "product", label: "Mueble" },
            { key: "price", label: "Precio", align: "end" },
            { key: "status", label: "Estado" },
            { key: "actions", label: "Acciones" },
          ]}
          rows={result.rows.map((product) => ({
            key: product.id,
            cells: {
              photo: <Photo product={product} />,
              product: (
                <CellTitle
                  title={product.name}
                  meta={[
                    product.sourceLabel,
                    product.dimensions,
                    `Visto el ${formatChileDateTime(product.lastSeenAt)}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                />
              ),
              price: <PriceCell product={product} />,
              status: (
                <StatusBadge tone={STATUS_TONE[product.status]}>
                  {STATUS_LABEL[product.status]}
                </StatusBadge>
              ),
              actions: <Actions product={product} volver={current} />,
            },
          }))}
          empty={
            filtered ? (
              <>
                No hay muebles con esos filtros.{" "}
                <Link
                  href="/admin/catalogo-externo"
                  className="font-extrabold text-brand-blue underline"
                >
                  Ver todos
                </Link>
              </>
            ) : (
              "Todavía no hay muebles: aparecen después de la primera revisión de los sitios."
            )
          }
          footer={`${String(result.total)} mueble${result.total === 1 ? "" : "s"} · página ${String(result.page)} de ${String(result.pageCount)}`}
        />
        <PaginationNav
          label="Páginas del catálogo externo"
          page={result.page}
          pageCount={result.pageCount}
          hrefFor={(page) =>
            `/admin/catalogo-externo${toExternalSearch({ ...query, page })}` as Route
          }
        />
      </AdminPanel>
    </>
  );
}

/** Última revisión de cada sitio: cuándo, cuántos muebles y si falló. */
function SourcesPanel({ sources }: { sources: readonly SourceSummary[] }) {
  return (
    <AdminPanel
      title="Sitios revisados"
      description="Revisados una vez por el equipo de desarrollo, respetando lo que cada sitio permite. La tienda no vuelve a consultarlos."
    >
      <ul className="grid gap-3 sm:grid-cols-2">
        {sources.map((s) => (
          <li key={s.source} className="flex flex-col gap-1 rounded-lg border border-border p-3">
            <span className="flex flex-wrap items-center justify-between gap-2">
              <strong>{s.label}</strong>
              {s.lastRun ? (
                <StatusBadge tone={SYNC_TONE[s.lastRun.status]}>
                  {s.lastRun.statusLabel}
                </StatusBadge>
              ) : (
                <StatusBadge tone="neutral">Sin revisar</StatusBadge>
              )}
            </span>
            <span className="text-[13px] text-text-secondary">
              {s.lastRun
                ? `${formatChileDateTime(s.lastRun.finishedAt)} · ${String(s.lastRun.found)} muebles · ${String(s.lastRun.created)} nuevos`
                : s.domain}
            </span>
            {s.lastRun?.error ? (
              <span className="text-[13px] text-text-secondary">{s.lastRun.error}</span>
            ) : null}
          </li>
        ))}
      </ul>
    </AdminPanel>
  );
}

function Photo({ product }: { product: ExternalProduct }) {
  if (!product.imageUrl) {
    return <span className="block size-14 rounded-md bg-cream" aria-hidden />;
  }
  return (
    /* eslint-disable-next-line @next/next/no-img-element -- foto del sitio de origen: solo se enlaza, no se descarga ni optimiza */
    <img
      src={product.imageUrl}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      className="size-14 rounded-md border border-border bg-surface object-contain"
    />
  );
}

function PriceCell({ product }: { product: ExternalProduct }) {
  return (
    <span className="flex flex-col items-end gap-1">
      <strong className="tabular-nums">{price(product.price)}</strong>
      {product.priceDropped && product.previousPrice !== null ? (
        <StatusBadge tone="green">Bajó de {formatPrice(product.previousPrice)}</StatusBadge>
      ) : null}
      {product.priceNote ? (
        <span className="text-[12px] text-text-secondary">{product.priceNote}</span>
      ) : null}
    </span>
  );
}

function Actions({ product, volver }: { product: ExternalProduct; volver: string }) {
  const hidden = (
    <>
      <input type="hidden" name="id" value={product.id} />
      <input type="hidden" name="volver" value={volver.replace(/^\?/, "")} />
    </>
  );
  return (
    <span className="flex flex-col items-start gap-1">
      <a
        href={product.url}
        target="_blank"
        rel="noopener noreferrer"
        className={TEXT_ACTION}
        aria-label={`Ver ${product.name} en el sitio de ${product.sourceLabel} (se abre en otra pestaña)`}
      >
        Ver en {product.sourceLabel}
      </a>
      {canDraft(product.status) ? (
        <form action={draftFromExternalAction}>
          {hidden}
          <button
            type="submit"
            className={TEXT_ACTION}
            aria-label={`Pasar ${product.name} a mi catálogo como borrador`}
          >
            Pasar a mi catálogo
          </button>
        </form>
      ) : product.importedProductId ? (
        <Link
          href={`/admin/productos/${product.importedProductId}` as Route}
          className={TEXT_ACTION}
        >
          Ver en mi catálogo
        </Link>
      ) : (
        <AdminMuted>El borrador se eliminó</AdminMuted>
      )}
      {statusActions(product.status).map((action) => (
        <form key={action} action={setExternalStatusAction}>
          {hidden}
          <input type="hidden" name="status" value={action} />
          <button
            type="submit"
            className={TEXT_ACTION}
            aria-label={`${ACTION_LABEL[action]}: ${product.name}`}
          >
            {ACTION_LABEL[action]}
          </button>
        </form>
      ))}
    </span>
  );
}
