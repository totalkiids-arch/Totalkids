"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { searchAdmin, type AdminSearchTarget } from "@/shared/lib/admin-nav-search";
import { SearchIcon } from "@/shared/ui/icons";

const KIND_LABEL: Record<AdminSearchTarget["kind"], string> = {
  section: "Sección",
  action: "Acción",
  data: "Buscar",
};

/**
 * Buscador «Ir a…» del menú del panel (combobox con lista). Ctrl+K / Cmd+K lo
 * enfoca desde cualquier página; `onOpenRequest` abre el menú en móvil.
 */
export function AdminQuickSearch({
  targets,
  allowedSections,
  onOpenRequest,
}: {
  targets: readonly AdminSearchTarget[];
  allowedSections: readonly string[];
  onOpenRequest?: () => void;
}) {
  const router = useRouter();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const results = searchAdmin(query, targets, allowedSections);
  const expanded = results.length > 0;
  const current = Math.min(active, results.length - 1);

  useEffect(() => {
    function onShortcut(event: globalThis.KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenRequest?.();
        // En móvil el menú se vuelve visible en el siguiente cuadro.
        requestAnimationFrame(() => input.current?.focus());
      }
    }
    document.addEventListener("keydown", onShortcut);
    return () => document.removeEventListener("keydown", onShortcut);
  }, [onOpenRequest]);

  function go(target: AdminSearchTarget | undefined) {
    if (!target) return;
    setQuery("");
    input.current?.blur();
    router.push(target.href as Route);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && expanded) {
      event.preventDefault();
      setActive((current + 1) % results.length);
    } else if (event.key === "ArrowUp" && expanded) {
      event.preventDefault();
      setActive((current - 1 + results.length) % results.length);
    } else if (event.key === "Enter" && expanded) {
      event.preventDefault();
      go(results[current]);
    } else if (event.key === "Escape" && query !== "") {
      // Solo limpia: no cierra el menú móvil.
      event.stopPropagation();
      event.nativeEvent.stopImmediatePropagation();
      setQuery("");
    }
  }

  const fieldId = `${id}-campo`;
  const listId = `${id}-lista`;
  const optionId = (n: number) => `${id}-op-${n}`;

  return (
    <div className="relative px-1 pt-2">
      <label htmlFor={fieldId} className="sr-only">
        Ir a una sección o acción
      </label>
      <div className="flex min-h-11 items-center gap-2 rounded-full border-2 border-input-border bg-input px-3 focus-within:border-brand-blue">
        <SearchIcon size={18} className="shrink-0 text-text-secondary" />
        <input
          ref={input}
          id={fieldId}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={expanded ? optionId(current) : undefined}
          placeholder="Ir a…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          className="min-w-0 flex-1 bg-transparent text-sm font-bold outline-none placeholder:text-text-secondary"
        />
        <kbd aria-hidden className="text-[11px] font-bold text-text-secondary max-[760px]:hidden">
          Ctrl K
        </kbd>
      </div>
      <p aria-live="polite" className="sr-only">
        {query.trim() === "" ? "" : `${results.length} resultado${results.length === 1 ? "" : "s"}`}
      </p>
      <ul
        id={listId}
        role="listbox"
        aria-label="Resultados"
        hidden={!expanded}
        className="absolute inset-x-1 top-full z-50 mt-1 max-h-80 overflow-y-auto rounded-2xl border-2 border-border bg-surface p-1 shadow-[0_12px_32px_rgb(31_42_68/0.18)]"
      >
        {results.map((target, n) => (
          <li
            key={target.id}
            id={optionId(n)}
            role="option"
            aria-selected={n === current}
            // El clic no le quita el foco al campo antes de navegar.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => go(target)}
            onMouseEnter={() => setActive(n)}
            className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-bold ${
              n === current ? "bg-soft-blue text-text-primary" : "text-text-body"
            }`}
          >
            <span className="min-w-0 truncate">{target.label}</span>
            <span className="shrink-0 text-[11px] font-extrabold text-text-secondary uppercase">
              {KIND_LABEL[target.kind]}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
