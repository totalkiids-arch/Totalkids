import type { ReactNode } from "react";

import { ADMIN_NAV_GROUPS, adminQuickActions, type AdminNavItem } from "@/shared/config/routes";
import { buildSearchTargets } from "@/shared/lib/admin-nav-search";

import { AdminFrame } from "./admin-frame";

interface AdminShellProps {
  /** Ítems del menú ya filtrados por rol: shared no decide permisos. */
  items: readonly AdminNavItem[];
  /** Rol visible en la barra superior ("Administrador", "Operador"). */
  roleLabel: string;
  /** Botón «Cerrar sesión»; lo entrega la feature auth desde el layout. */
  signOut: ReactNode;
  children: ReactNode;
}

/** Estructura del panel administrativo: menú lateral agrupado, barra superior y contenido. */
export function AdminShell({ items, roleLabel, signOut, children }: AdminShellProps) {
  const groups = ADMIN_NAV_GROUPS.map((group) => ({
    group,
    items: items
      .filter((item) => item.group === group)
      .map(({ href, label, icon }) => ({ href, label, icon })),
  })).filter((group) => group.items.length > 0);
  // El buscador solo ofrece lo que el rol ya ve en el menú.
  const search = {
    targets: buildSearchTargets(items, adminQuickActions),
    allowedSections: items.map((item) => item.section),
  };

  return (
    <AdminFrame groups={groups} search={search} roleLabel={roleLabel} signOut={signOut}>
      {children}
    </AdminFrame>
  );
}
