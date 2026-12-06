"use client";

import type { Route } from "next";
import Form from "next/form";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { SearchIcon } from "@/shared/ui/icons";
import { ProductPhoto } from "@/shared/ui/product-photo";

import {
  EMPTY_SUGGESTIONS,
  SUGGEST_MIN_LENGTH,
  type SearchSuggestions,
} from "../domain/catalog-query";
import { formatClp } from "../domain/product";

/** Espera desde la última tecla antes de pedir sugerencias. */
const DEBOUNCE_MS = 180;

type Option = { id: string; href: Route };

const searchHref = (q: string) => `/catalogo?q=${encodeURIComponent(q)}` as Route;

/**
 * Buscador de la cabecera con sugerencias mientras se escribe (RF-02): categorías
 * y productos más relevantes, tolerando errores de tipeo, plurales y sinónimos
 * (lo resuelve la API). Combobox accesible: flechas para recorrer, Enter para
 * abrir, Escape para cerrar. Sin JavaScript es el formulario GET de siempre.
 */
export function SearchBox() {
  const router = useRouter();
  const pathname = usePathname();
  const baseId = useId();
  const listId = `${baseId}-sugerencias`;
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<{ q: string; data: SearchSuggestions }>({
    q: "",
    data: EMPTY_SUGGESTIONS,
  });
  const [active, setActive] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);

  const term = q.trim();
  const ready = term.length >= SUGGEST_MIN_LENGTH;

  // Pide sugerencias con espera y cancela la petición anterior.
  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/buscar?q=${encodeURIComponent(term)}`, {
          signal: controller.signal,
        });
        const data = (await response.json()) as SearchSuggestions;
        setResults({ q: term, data });
        setActive(-1);
      } catch {
        // Cancelada o sin red: se conservan las anteriores.
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, ready]);

  // Al navegar se cierra (ajuste durante el render, sin efecto).
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setOpen(false);
  }

  // Clic fuera: se cierra.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const { data } = results;
  const current = ready && results.q === term;
  const options: Option[] = current
    ? [
        ...data.categories.map((c) => ({
          id: `${baseId}-c-${c.slug}`,
          href: `/catalogo?categoria=${encodeURIComponent(c.slug)}` as Route,
        })),
        ...data.products.map((p) => ({
          id: `${baseId}-p-${p.slug}`,
          href: `/producto/${encodeURIComponent(p.slug)}` as Route,
        })),
        ...(data.total > 0 ? [{ id: `${baseId}-todos`, href: searchHref(term) }] : []),
      ]
    : [];
  const showPanel = open && ready && (current || loading);
  const activeId = showPanel ? options[active]?.id : undefined;

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      setActive(-1);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!options.length) return;
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      // Recorre -1 (el campo) … último y vuelve a empezar.
      setActive((i) => {
        const next = i + step;
        if (next >= options.length) return -1;
        if (next < -1) return options.length - 1;
        return next;
      });
      return;
    }
    if (event.key === "Enter" && showPanel && active >= 0) {
      const option = options[active];
      if (!option) return;
      event.preventDefault();
      setOpen(false);
      router.push(option.href);
    }
  }

  const optionClass = (id: string) =>
    `flex min-h-12 items-center gap-3 rounded-2xl px-3 py-1.5 ${id === activeId ? "bg-soft-yellow" : "hover:bg-soft-yellow"}`;

  return (
    <div
      ref={rootRef}
      className="relative order-3 min-w-0 basis-full lg:order-none lg:flex-[1_1_320px] lg:basis-auto"
    >
      <Form
        action="/catalogo"
        role="search"
        onSubmit={() => setOpen(false)}
        className="flex min-w-0 items-center rounded-full border-2 border-input-border bg-input py-1 pr-1 pl-4 sm:pl-5"
      >
        <label htmlFor={`${baseId}-q`} className="sr-only">
          Buscar productos
        </label>
        <input
          id={`${baseId}-q`}
          name="q"
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-activedescendant={activeId}
          autoComplete="off"
          placeholder="Busca mesas, camas, libreros…"
          value={q}
          onChange={(event) => {
            setQ(event.currentTarget.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className="h-10 min-w-0 flex-1 bg-transparent text-base text-text-primary outline-none placeholder:text-text-secondary"
        />
        <button
          type="submit"
          aria-label="Buscar"
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-blue text-white"
        >
          <SearchIcon size={20} />
        </button>
      </Form>

      <p aria-live="polite" className="sr-only">
        {showPanel && current
          ? data.total > 0
            ? `${data.total} ${data.total === 1 ? "producto encontrado" : "productos encontrados"}. Usa las flechas para recorrer las sugerencias.`
            : `Sin resultados para ${term}.`
          : ""}
      </p>

      <div
        id={listId}
        role="listbox"
        aria-label="Sugerencias de búsqueda"
        hidden={!showPanel}
        className="absolute inset-x-0 top-[calc(100%+8px)] z-50 max-h-[70dvh] overflow-y-auto rounded-3xl border-2 border-border bg-surface p-2 shadow-[0_12px_32px_rgb(31_42_68/0.18)]"
      >
        {!current ? (
          <p className="px-3 py-3 text-sm font-bold text-text-secondary">Buscando…</p>
        ) : options.length === 0 ? (
          <div className="flex flex-col gap-1 px-3 py-3">
            <p className="font-extrabold text-text-primary">Sin resultados para «{term}»</p>
            <p className="text-sm text-text-secondary">
              Prueba con otra palabra, por ejemplo «mesa», «cuna» o «repisa».
            </p>
          </div>
        ) : (
          <>
            {data.categories.length > 0 ? (
              <div role="group" aria-labelledby={`${baseId}-g-cat`} className="pb-1">
                <p
                  id={`${baseId}-g-cat`}
                  className="px-3 pt-1.5 pb-1 text-xs font-extrabold tracking-wide text-text-secondary uppercase"
                >
                  Categorías
                </p>
                {data.categories.map((c) => {
                  const id = `${baseId}-c-${c.slug}`;
                  return (
                    <Link
                      key={c.slug}
                      id={id}
                      role="option"
                      aria-selected={id === activeId}
                      tabIndex={-1}
                      href={`/catalogo?categoria=${encodeURIComponent(c.slug)}` as Route}
                      className={`${optionClass(id)} font-extrabold text-text-primary`}
                    >
                      <span
                        aria-hidden
                        className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-soft-yellow text-brand-navy"
                      >
                        <SearchIcon size={16} />
                      </span>
                      {c.name}
                    </Link>
                  );
                })}
              </div>
            ) : null}
            {data.products.length > 0 ? (
              <div role="group" aria-labelledby={`${baseId}-g-prod`}>
                <p
                  id={`${baseId}-g-prod`}
                  className="px-3 pt-1.5 pb-1 text-xs font-extrabold tracking-wide text-text-secondary uppercase"
                >
                  Productos
                </p>
                {data.products.map((p) => {
                  const id = `${baseId}-p-${p.slug}`;
                  return (
                    <Link
                      key={p.slug}
                      id={id}
                      role="option"
                      aria-selected={id === activeId}
                      tabIndex={-1}
                      href={`/producto/${encodeURIComponent(p.slug)}` as Route}
                      className={optionClass(id)}
                    >
                      <span aria-hidden className="w-12 shrink-0">
                        <ProductPhoto
                          image={p.image ? { ...p.image, alt: "" } : null}
                          sizes="48px"
                          className="rounded-xl border border-border"
                        />
                      </span>
                      <span className="line-clamp-2 min-w-0 flex-1 text-sm leading-snug font-bold text-text-primary sm:text-base">
                        {p.name}
                      </span>
                      <span className="shrink-0 text-right text-sm font-extrabold text-text-primary">
                        {p.priceFrom ? (
                          <span className="block text-xs font-bold text-text-secondary">Desde</span>
                        ) : null}
                        {formatClp(p.price)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
            {data.total > 0 ? (
              <Link
                id={`${baseId}-todos`}
                role="option"
                aria-selected={`${baseId}-todos` === activeId}
                tabIndex={-1}
                href={searchHref(term)}
                className={`${optionClass(`${baseId}-todos`)} mt-1 justify-center border-t-2 border-border font-extrabold text-brand-blue`}
              >
                Ver {data.total === 1 ? "el resultado" : `los ${data.total} resultados`} →
              </Link>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
