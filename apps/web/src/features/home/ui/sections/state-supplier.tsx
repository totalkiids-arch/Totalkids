import { StateSupplierSeal } from "@/shared/ui/brand/state-supplier-seal";

/** Franja con el sello de proveedores del Estado, antes de «Compra por nivel». */
export function StateSupplier() {
  return (
    <section aria-label="Proveedores del Estado" className="mx-auto max-w-7xl px-4 pb-6 sm:px-6">
      <div className="flex justify-center rounded-[28px] bg-surface px-6 py-6 shadow-[0_2px_0_var(--color-border)] sm:py-7">
        <StateSupplierSeal sizes="300px" className="max-h-16 sm:max-h-20" />
      </div>
    </section>
  );
}
