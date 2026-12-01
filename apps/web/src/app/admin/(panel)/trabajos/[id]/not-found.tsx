import { ButtonLink } from "@/shared/ui/button";

export default function NotFound() {
  return (
    <section aria-labelledby="trabajo-no-encontrado" className="flex max-w-2xl flex-col gap-4">
      <h1 id="trabajo-no-encontrado" className="font-heading text-3xl font-extrabold sm:text-4xl">
        No encontramos este trabajo
      </h1>
      <p className="text-lg text-text-body">
        Puede que se haya eliminado. Revisa el listado de trabajos realizados.
      </p>
      <ButtonLink href="/admin/trabajos" className="self-start">
        Volver a trabajos realizados
      </ButtonLink>
    </section>
  );
}
