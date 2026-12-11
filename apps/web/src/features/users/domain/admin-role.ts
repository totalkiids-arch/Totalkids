/**
 * Roles internos del panel y qué secciones ve cada uno (SRS 2.3, RF-31, CA-07).
 * Dominio puro: sin React, Next.js ni acceso a red.
 *
 * Esto decide qué se muestra en la interfaz. La autorización real la aplica la
 * API en cada operación (RF-31).
 */
export const ADMIN_ROLES = ["admin", "operator"] as const;

export type AdminRole = (typeof ADMIN_ROLES)[number];

export const ADMIN_ROLE_LABEL: Record<AdminRole, string> = {
  admin: "Administrador",
  operator: "Operador",
};

export function isAdminRole(value: unknown): value is AdminRole {
  return typeof value === "string" && (ADMIN_ROLES as readonly string[]).includes(value);
}

/** Las secciones del panel, en el orden del menú de la maqueta. */
export const ADMIN_SECTIONS = [
  "resumen",
  "pedidos",
  "pagos",
  "productos",
  "categorias",
  "inventario",
  "catalogo-externo",
  "cupones",
  "despacho",
  "compras",
  "banners",
  "trabajos",
  "solicitudes",
  "suscriptores",
  "correos",
  "reportes",
  "monitoreo",
  "usuarios",
  "actividad",
  "apariencia",
] as const;

export type AdminSection = (typeof ADMIN_SECTIONS)[number];

/**
 * El operador consulta y gestiona pedidos, pagos, solicitudes y correos, sin catálogo,
 * configuración, reportes ni usuarios (SRS 2.3; igual que los x-roles de la API).
 * El detalle de pedido es parte de "pedidos".
 */
export const OPERATOR_SECTIONS: readonly AdminSection[] = [
  "resumen",
  "pedidos",
  "pagos",
  "solicitudes",
  "correos",
];

export function canAccessSection(role: AdminRole, section: AdminSection): boolean {
  return role === "admin" || OPERATOR_SECTIONS.includes(section);
}
