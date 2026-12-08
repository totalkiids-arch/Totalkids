import { categoryCopy } from "../domain/category-copy";
import type { StoreCategory } from "../domain/product";

/**
 * Introducción de una categoría, bajo los productos: texto propio para la
 * página de la categoría (también lo leen los buscadores). Nada si no tiene.
 */
export function CategoryIntro({ category }: { category: StoreCategory }) {
  const { intro } = categoryCopy(category);
  if (intro.length === 0) return null;
  return (
    <section aria-labelledby="sobre-categoria" className="mx-auto max-w-7xl px-4 pb-10 sm:px-6">
      <div className="flex max-w-3xl flex-col gap-3 rounded-[28px] bg-surface p-6 shadow-[0_2px_0_var(--color-border)] sm:p-8">
        <h2 id="sobre-categoria" className="text-2xl font-extrabold">
          Sobre {category.label.toLowerCase()}
        </h2>
        {intro.map((paragraph) => (
          <p key={paragraph.slice(0, 24)} className="text-text-secondary">
            {paragraph}
          </p>
        ))}
      </div>
    </section>
  );
}
