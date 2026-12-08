import type { Metadata } from "next";

import { CatalogScreen, countActiveFilters, parseCatalogQuery } from "@/features/catalog";

export async function generateMetadata({
  searchParams,
}: PageProps<"/catalogo">): Promise<Metadata> {
  const query = parseCatalogQuery(await searchParams);
  const filtered = query.q !== "" || query.page > 1 || countActiveFilters(query) > 0;
  return {
    title: query.q ? `Resultados para «${query.q}»` : "Catálogo de muebles infantiles",
    description:
      "Cunas, mesas, sillas, mudadores, libreros y material Montessori y Pikler, fabricados en nuestro taller de Temuco para hogares, jardines infantiles y colegios.",
    // Las combinaciones de búsqueda y filtros no se indexan: solo el catálogo y sus categorías.
    ...(filtered ? { robots: { index: false, follow: true } } : {}),
    alternates: { canonical: "/catalogo" },
  };
}

export default async function Page({ searchParams }: PageProps<"/catalogo">) {
  // La categoría va en la ruta (/catalogo/cunas): las URLs antiguas con
  // ?categoria= las redirige el proxy (src/proxy.ts) antes de llegar aquí.
  const query = { ...parseCatalogQuery(await searchParams), category: null };
  return <CatalogScreen query={query} />;
}
