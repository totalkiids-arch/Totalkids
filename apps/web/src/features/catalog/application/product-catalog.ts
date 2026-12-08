import type { CatalogPage, CatalogQuery, SearchSuggestions } from "../domain/catalog-query";
import type { ProductSummary, StoreCategory } from "../domain/product";
import type { ProductDetail } from "../domain/product-detail";

/** Puerto: origen de los productos del catálogo. La infraestructura lo implementa. */
export interface ProductCatalog {
  /** Categorías activas en el orden del panel (encabezado y catálogo). */
  listCategories(): Promise<StoreCategory[]>;
  listFeatured(): Promise<ProductSummary[]>;
  /** Búsqueda, filtros, orden y paginación (RF-01, RF-02). */
  search(query: CatalogQuery): Promise<CatalogPage>;
  /** Sugerencias del buscador mientras se escribe: categorías y productos más relevantes. */
  suggest(q: string): Promise<SearchSuggestions>;
  /** Ficha de un producto activo (RF-03, RF-04); null si no existe o está inactivo. */
  getBySlug(slug: string): Promise<ProductDetail | null>;
  /** Productos que complementan al indicado, sin incluirlo. */
  listRelated(slug: string, limit: number): Promise<ProductSummary[]>;
  /** Slugs de los productos activos, para prerenderizar fichas. */
  listSlugs(): Promise<string[]>;
  /** Todos los productos activos (el sitemap, con su foto principal). */
  listAll(): Promise<ProductSummary[]>;
}
