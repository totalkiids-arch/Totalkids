import type { Route } from "next";

import { categoryPath } from "./catalog-paths";

export interface NavItem {
  href: Route;
  label: string;
}

/** Color de cada píldora de categoría (ver StoreHeader). */
export type CategoryTone =
  "blue" | "purple" | "green" | "yellow" | "red" | "navy" | "outline" | "offer";

export interface CategoryNavItem extends NavItem {
  tone: CategoryTone;
  icon?: "star";
}

/** Categoría de la barra del encabezado: slug del panel y nombre visible. */
export interface HeaderCategory {
  slug: string;
  label: string;
}

/** Categorías de partida: la barra las usa si la API no responde. */
export const DEFAULT_HEADER_CATEGORIES: readonly HeaderCategory[] = [
  { slug: "cunas", label: "Cunas y camas" },
  { slug: "mesas", label: "Mesas" },
  { slug: "sillas", label: "Sillas" },
  { slug: "mudadores", label: "Mudadores" },
  { slug: "almacenamiento", label: "Almacenamiento" },
  { slug: "montessori-pikler", label: "Montessori y Pikler" },
  { slug: "junji", label: "Línea JUNJI" },
];

/** Color fijo de las categorías de partida, como en la maqueta. */
const CATEGORY_TONE: Readonly<Record<string, CategoryTone>> = {
  cunas: "purple",
  mesas: "blue",
  sillas: "red",
  mudadores: "green",
  almacenamiento: "yellow",
  "montessori-pikler": "navy",
  junji: "outline",
};

/** Colores que se turnan las categorías nuevas agregadas desde el panel. */
const NEW_CATEGORY_TONES: readonly CategoryTone[] = [
  "blue",
  "purple",
  "green",
  "yellow",
  "red",
  "navy",
];

/**
 * Píldoras del encabezado: las categorías activas del panel (las nuevas
 * aparecen solas, en su orden) más "Servicios especiales" y "Ofertas".
 */
export function buildCategoryNav(categories: readonly HeaderCategory[]): CategoryNavItem[] {
  return [
    ...categories.map((category, index): CategoryNavItem => ({
      href: categoryPath(category.slug) as Route,
      label: category.label,
      tone:
        CATEGORY_TONE[category.slug] ??
        NEW_CATEGORY_TONES[index % NEW_CATEGORY_TONES.length] ??
        "blue",
    })),
    { href: "/servicios", label: "Servicios especiales", tone: "green", icon: "star" },
    { href: "/catalogo?ofertas=1" as Route, label: "Ofertas", tone: "offer" },
  ];
}

/** Barra con las categorías de partida (sitemap y respaldo sin API). */
export const categoryNav = buildCategoryNav(DEFAULT_HEADER_CATEGORIES);

/** Columna "Categorías" del pie de página. */
export const footerCategoryNav = [
  { href: "/catalogo/cunas" as Route, label: "Cunas y camas" },
  { href: "/catalogo/mesas" as Route, label: "Mesas" },
  { href: "/catalogo/sillas" as Route, label: "Sillas" },
  { href: "/catalogo/mudadores" as Route, label: "Mudadores" },
  { href: "/catalogo/almacenamiento" as Route, label: "Almacenamiento" },
  { href: "/catalogo/montessori-pikler" as Route, label: "Montessori y Pikler" },
] as const satisfies readonly NavItem[];

/** Columna "Ayuda" del pie de página. */
export const footerHelpNav = [
  { href: "/nosotros", label: "Quiénes somos" },
  { href: "/politicas#despacho", label: "Despachos y retiro" },
  { href: "/politicas#compra", label: "Medios de pago" },
  { href: "/politicas#cambios", label: "Cambios y garantía" },
  { href: "/servicios", label: "Guía de armado" },
  { href: "/politicas", label: "Preguntas frecuentes" },
] as const satisfies readonly NavItem[];

/** Grupos del menú lateral del panel, en el orden de la maqueta. */
export const ADMIN_NAV_GROUPS = ["Principal", "Tienda", "Relaciones", "Administración"] as const;
export type AdminNavGroup = (typeof ADMIN_NAV_GROUPS)[number];

/** Ícono de cada enlace del panel (AdminShell lo traduce al componente). */
export type AdminNavIcon =
  | "grid"
  | "bag"
  | "card"
  | "box"
  | "tag"
  | "truck"
  | "image"
  | "mail"
  | "users"
  | "chart"
  | "clock";

export interface AdminNavItem extends NavItem {
  group: AdminNavGroup;
  icon: AdminNavIcon;
  /**
   * Sección del panel. Qué rol la ve lo decide features/users (canAccessSection);
   * el layout filtra antes de entregar el menú a AdminShell.
   */
  section: string;
}

/** Menú lateral del panel administrativo (todas las secciones, sin filtrar por rol). */
export const adminNav = [
  { href: "/admin", label: "Resumen", group: "Principal", icon: "grid", section: "resumen" },
  { href: "/admin/pedidos", label: "Pedidos", group: "Principal", icon: "bag", section: "pedidos" },
  {
    href: "/admin/pagos",
    label: "Pagos y conciliación",
    group: "Principal",
    icon: "card",
    section: "pagos",
  },
  {
    href: "/admin/productos",
    label: "Productos",
    group: "Tienda",
    icon: "box",
    section: "productos",
  },
  {
    href: "/admin/categorias",
    label: "Categorías",
    group: "Tienda",
    icon: "grid",
    section: "categorias",
  },
  {
    href: "/admin/inventario",
    label: "Inventario",
    group: "Tienda",
    icon: "box",
    section: "inventario",
  },
  {
    href: "/admin/catalogo-externo",
    label: "Catálogo externo",
    group: "Tienda",
    icon: "box",
    section: "catalogo-externo",
  },
  { href: "/admin/cupones", label: "Cupones", group: "Tienda", icon: "tag", section: "cupones" },
  {
    href: "/admin/despacho",
    label: "Despacho y retiro",
    group: "Tienda",
    icon: "truck",
    section: "despacho",
  },
  {
    href: "/admin/compras",
    label: "Compras en línea",
    group: "Tienda",
    icon: "bag",
    section: "compras",
  },
  { href: "/admin/banners", label: "Banners", group: "Tienda", icon: "image", section: "banners" },
  {
    href: "/admin/trabajos",
    label: "Trabajos realizados",
    group: "Tienda",
    icon: "image",
    section: "trabajos",
  },
  {
    href: "/admin/solicitudes",
    label: "Solicitudes",
    group: "Relaciones",
    icon: "mail",
    section: "solicitudes",
  },
  {
    href: "/admin/suscriptores",
    label: "Suscriptores",
    group: "Relaciones",
    icon: "users",
    section: "suscriptores",
  },
  {
    href: "/admin/correos",
    label: "Correos",
    group: "Relaciones",
    icon: "mail",
    section: "correos",
  },
  {
    href: "/admin/reportes",
    label: "Reportes",
    group: "Administración",
    icon: "chart",
    section: "reportes",
  },
  {
    href: "/admin/monitoreo",
    label: "Monitoreo",
    group: "Administración",
    icon: "chart",
    section: "monitoreo",
  },
  {
    href: "/admin/usuarios",
    label: "Usuarios y roles",
    group: "Administración",
    icon: "users",
    section: "usuarios",
  },
  {
    href: "/admin/actividad",
    label: "Historial de actividad",
    group: "Administración",
    icon: "clock",
    section: "actividad",
  },
  {
    href: "/admin/apariencia",
    label: "Apariencia de la tienda",
    group: "Administración",
    icon: "image",
    section: "apariencia",
  },
] as const satisfies readonly AdminNavItem[];

/**
 * ¿El enlace del menú corresponde a la página actual? El resumen solo en /admin;
 * el resto también en sus subrutas (/admin/pedidos/[id], /admin/productos/nuevo).
 */
export function isActiveAdminHref(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin" || pathname === "/admin/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
