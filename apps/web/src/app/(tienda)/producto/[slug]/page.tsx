import type { Metadata } from "next";

import { addToCartAction } from "@/features/cart";
import { listProductSlugs, loadProductDetail, ProductDetailScreen } from "@/features/catalog";
import { arePurchasesEnabled } from "@/features/store-status";

/** Prerenderiza las fichas publicadas; un slug nuevo se genera al primer pedido. */
export async function generateStaticParams() {
  const slugs = await listProductSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/producto/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await loadProductDetail(slug);
  if (!product) return { title: "Producto no encontrado", robots: { index: false } };
  // "Túnel de madera con espejo Montessori · Montessori y Pikler | Total Kids":
  // el nombre y la categoría son las palabras que la gente busca.
  const title = `${product.name} · ${product.category}`;
  const cover = product.images[0];
  return {
    title,
    description: product.summary,
    alternates: { canonical: `/producto/${product.slug}` },
    openGraph: {
      title,
      description: product.summary,
      type: "website",
      ...(cover
        ? { images: [{ url: cover.src, width: cover.width, height: cover.height, alt: cover.alt }] }
        : {}),
    },
  };
}

export default async function Page({ params }: PageProps<"/producto/[slug]">) {
  const { slug } = await params;
  const purchasesEnabled = await arePurchasesEnabled();
  return (
    <ProductDetailScreen
      slug={slug}
      addToCart={addToCartAction}
      purchasesPaused={!purchasesEnabled}
    />
  );
}
