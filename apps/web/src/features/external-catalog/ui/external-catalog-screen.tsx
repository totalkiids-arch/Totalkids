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
import { buttonClasses } from "@/shared/ui/button";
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
import {
  draftFromExternalAction,
  requestSyncAction,
  setExternalStatusAction,
} from "./external-catalog-actions";
import { RefreshWhilePending } from "./refresh-while-pending";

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
    message:
      "Activa en Categorías «Línea JUNJI» (sitios institucionales) o «Montessori y Pikler» (sitios de hogar) para pasar muebles a tu catálogo.",
    tone: "warning",
  },
  "no-existe": { message: "Ese mueble ya no existe en el catálogo externo.", tone: "warning" },
  "en-cola": {
    message:
      "Revisión en cola: se hace en segundo plano y puede tardar varios minutos. Esta página se actualiza sola.",
    tone: "success",
  },
  "no-disponible": {
    message: "Ese sitio ya está en cola o se revisó hace poco: espera la hora indicada.",
    tone: "warning",
  },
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
 * Panel administrativo · Catálogo externo (Línea JUNJI y hogar). Solo Administrador: la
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
        title="Catálogo externo"
        description="Muebles de otros fabricantes (Línea JUNJI y hogar), como referencia interna: sus fotos y textos no se publican en la tienda."
      />
      {notice ? <LiveNotice message={notice.message} tone={notice.tone} /> : null}

      <InfoNote>
        Es solo referencia interna: nada de esta lista se ve en la tienda. Las fotos y textos son de
        cada fabricante; «Pasar a mi catálogo» crea un borrador con el nombre, las medidas y el
        precio sugerido, y tú agregas fotos y descripción propias antes de publicarlo.
      </InfoNote>

      <SourcesPanel sources={result.sources} volver={current} />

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
                <span className="flex flex-col gap-1">
                  <CellTitle
                    title={product.name}
                    meta={[
                      product.sourceLabel,
                      product.originCategory,
                      product.dimensions,
                      `Visto el ${formatChileDateTime(product.lastSeenAt)}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  />
                  <ProductSheet product={product} />
                </span>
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

const PENDING_LABEL = { queued: "En cola", running: "Revisando…" } as const;

/** Última revisión de cada sitio y «Revisar ahora» (cuándo, cuántos muebles y si falló). */
function SourcesPanel({ sources, volver }: { sources: readonly SourceSummary[]; volver: string }) {
  const back = <input type="hidden" name="volver" value={volver.replace(/^\?/, "")} />;
  const anyPending = sources.some((s) => s.pending);
  const anyAvailable = sources.some((s) => !s.pending && !s.availableAt);
  return (
    <AdminPanel
      title="Sitios revisados"
      description="«Revisar ahora» lee el sitio en segundo plano respetando lo que permite (3 s entre páginas): puede tardar varios minutos. Para no cargarlo, un sitio revisado hace poco espera unas horas."
      actions={
        <form action={requestSyncAction}>
          {back}
          <button
            type="submit"
            disabled={!anyAvailable}
            className={buttonClasses({ variant: "primary" })}
          >
            Revisar todos
          </button>
        </form>
      }
    >
      <RefreshWhilePending active={anyPending} />
      <ul className="grid gap-3 sm:grid-cols-2">
        {sources.map((s) => (
          <li key={s.source} className="flex flex-col gap-1 rounded-lg border border-border p-3">
            <span className="flex flex-wrap items-center justify-between gap-2">
              <strong>{s.label}</strong>
              {s.pending ? (
                <StatusBadge tone="blue">{PENDING_LABEL[s.pending.status]}</StatusBadge>
              ) : s.lastRun ? (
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
            {s.pending ? null : s.availableAt ? (
              <AdminMuted>
                Podrás revisarlo de nuevo desde el {formatChileDateTime(s.availableAt)}.
              </AdminMuted>
            ) : (
              <form action={requestSyncAction}>
                {back}
                <input type="hidden" name="source" value={s.source} />
                <button
                  type="submit"
                  className={TEXT_ACTION}
                  aria-label={`Revisar ahora ${s.label}`}
                >
                  Revisar ahora
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </AdminPanel>
  );
}

/**
 * Ficha del sitio de origen: descripción, detalles y todas las fotos (enlazadas
 * a su sitio). Plegada por defecto para que la tabla siga siendo compacta.
 */
function ProductSheet({ product }: { product: ExternalProduct }) {
  const photos = product.imageUrls;
  if (!product.description && product.details.length === 0 && photos.length <= 1) return null;
  const paragraphs = (product.description ?? "").split(/\n{2,}/).filter(Boolean);
  return (
    <details className="max-w-xl text-sm">
      <summary className="cursor-pointer font-extrabold text-brand-blue">
        Ver ficha{photos.length > 1 ? ` (${String(photos.length)} fotos)` : ""}
      </summary>
      <div className="mt-2 flex flex-col gap-3 rounded-lg border border-border bg-background p-3">
        <p className="text-[12px] font-bold text-text-secondary">
          Contenido de {product.sourceLabel}: solo como referencia, no se publica en la tienda.
        </p>
        {photos.length > 0 ? (
          <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {photos.map((src, i) => (
              <li key={src}>
                <a
                  href={src}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Foto ${String(i + 1)} de ${product.name} (se abre en otra pestaña)`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- foto del sitio de origen: solo se enlaza */}
                  <img
                    src={src}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="aspect-square w-full rounded-md border border-border bg-surface object-contain"
                  />
                </a>
              </li>
            ))}
          </ul>
        ) : null}
        {product.details.length > 0 ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            {product.details.map((d) => (
              <div key={d.label} className="contents">
                <dt className="font-extrabold">{d.label}</dt>
                <dd>{d.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {paragraphs.map((p, i) => (
          <p key={i} className="whitespace-pre-line text-text-body">
            {p}
          </p>
        ))}
      </div>
    </details>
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
