import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  CatalogScreen,
  categoryCopy,
  countActiveFilters,
  listStoreCategories,
  parseCatalogQuery,
  parseCategorySlug,
  type CatalogQuery,
  type StoreCategory,
} from "@/features/catalog";
import { categoryPath } from "@/shared/config/catalog-paths";

/** Categoría activa de la ruta; null si no existe o no está activa (404). */
async function findCategory(raw: string): Promise<StoreCategory | null> {
  const slug = parseCategorySlug(raw);
  if (!slug) return null;
  const categories = await listStoreCategories();
  return categories.find((c) => c.slug === slug) ?? null;
}

/** La consulta de la URL, con la categoría que viene en la ruta. */
async function queryOf(
  category: StoreCategory,
  searchParams: PageProps<"/catalogo/[categoria]">["searchParams"],
): Promise<CatalogQuery> {
  return { ...parseCatalogQuery(await searchParams), category: category.slug };
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/catalogo/[categoria]">): Promise<Metadata> {
  const category = await findCategory((await params).categoria);
  if (!category) return { title: "Categoría no encontrada", robots: { index: false } };

  const query = await queryOf(category, searchParams);
  const filtered = query.q !== "" || query.page > 1 || countActiveFilters(query) > 0;
  const { title, description } = categoryCopy(category);
  const path = categoryPath(category.slug);
  return {
    title: query.q ? `Resultados para «${query.q}» en ${category.label}` : title,
    description,
    // Solo la categoría sola se indexa; sus búsquedas y filtros, no.
    ...(filtered ? { robots: { index: false, follow: true } } : {}),
    // Sin openGraph propio: así hereda la imagen por defecto del sitio (app/opengraph-image).
    alternates: { canonical: path },
  };
}

/** Catálogo de una categoría (`/catalogo/cunas`): su URL propia, la que se indexa. */
export default async function Page({ params, searchParams }: PageProps<"/catalogo/[categoria]">) {
  const category = await findCategory((await params).categoria);
  if (!category) notFound();
  return <CatalogScreen query={await queryOf(category, searchParams)} />;
}
