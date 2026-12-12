import type { Route } from "next";

import { categoryPath } from "./catalog-paths";

export interface NavItem {
  href: Route;
  label: string;
}

/**
 * Paleta de las píldoras de categoría: los colores de la marca y del logo. El
 * panel elige uno por categoría (la API acepta estos mismos ids) y cada color
 * lo usa una sola categoría activa. Todas las combinaciones cumplen AA.
 */
export const CATEGORY_COLORS = [
  { id: "blue", label: "Azul" },
  { id: "purple", label: "Morado" },
  { id: "green", label: "Verde" },
  { id: "yellow", label: "Amarillo" },
  { id: "red", label: "Rojo" },
  { id: "navy", label: "Azul marino" },
  { id: "outline", label: "Blanco con borde" },
  { id: "orange", label: "Naranjo" },
  { id: "sky", label: "Celeste" },
  { id: "lime", label: "Verde claro" },
  { id: "lavender", label: "Lila" },
] as const;

export type CategoryColor = (typeof CATEGORY_COLORS)[number]["id"];

/** Color de cada píldora del encabezado: los de categoría más el de «Ofertas». */
export type CategoryTone = CategoryColor | "offer";

/** Clases de cada color (encabezado de la tienda y vista previa del panel). */
export const CATEGORY_TONE_CLASS: Record<CategoryTone, string> = {
  blue: "bg-brand-blue text-white",
  purple: "bg-brand-purple text-white",
  green: "bg-brand-green text-white",
  yellow: "bg-brand-yellow text-brand-navy",
  red: "bg-brand-red text-white",
  navy: "bg-brand-navy text-white",
  outline: "border-2 border-brand-navy bg-surface text-brand-navy",
  orange: "bg-logo-orange text-brand-navy",
  sky: "bg-logo-sky text-brand-navy",
  lime: "bg-logo-green text-brand-navy",
  lavender: "bg-soft-purple text-brand-purple",
  offer: "bg-offer text-offer-ink",
};

export function isCategoryColor(value: unknown): value is CategoryColor {
  return CATEGORY_COLORS.some((c) => c.id === value);
}

export interface CategoryNavItem extends NavItem {
  tone: CategoryTone;
  icon?: "star";
}

/** Categoría de la barra del encabezado: slug del panel, nombre visible y color elegido. */
export interface HeaderCategory {
  slug: string;
  label: string;
  /** Color elegido en el panel; null o ausente = uno libre de la paleta. */
  color?: CategoryColor | null;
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

/** Color de partida de las categorías de la maqueta, si nadie más lo tomó. */
const DEFAULT_CATEGORY_COLOR: Readonly<Record<string, CategoryColor>> = {
  cunas: "purple",
  mesas: "blue",
  sillas: "red",
  mudadores: "green",
  almacenamiento: "yellow",
  "montessori-pikler": "navy",
  junji: "outline",
};

/**
 * Color de cada categoría, en el mismo orden: el elegido en el panel; si no
 * tiene, el de partida o el primero de la paleta que nadie usa. Así dos
 * categorías no repiten color mientras queden colores libres.
 */
export function resolveCategoryColors(
  categories: readonly Pick<HeaderCategory, "slug" | "color">[],
): CategoryColor[] {
  const used = new Set<CategoryColor>(categories.flatMap((c) => (c.color ? [c.color] : [])));
  return categories.map((category, index) => {
    if (category.color) return category.color;
    const preferred = DEFAULT_CATEGORY_COLOR[category.slug];
    const color =
      preferred && !used.has(preferred)
        ? preferred
        : (CATEGORY_COLORS.find((c) => !used.has(c.id))?.id ??
          CATEGORY_COLORS[index % CATEGORY_COLORS.length]?.id ??
          "blue");
    used.add(color);
    return color;
  });
}

/**
 * Píldoras del encabezado: las categorías activas del panel (las nuevas
 * aparecen solas, en su orden) más "Servicios especiales" y "Ofertas".
 */
export function buildCategoryNav(categories: readonly HeaderCategory[]): CategoryNavItem[] {
  const colors = resolveCategoryColors(categories);
  return [
    ...categories.map((category, index): CategoryNavItem => ({
      href: categoryPath(category.slug) as Route,
      label: category.label,
      tone: colors[index] ?? "blue",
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
  { href: "/servicios", label: "Servicios especiales" },
  { href: "/politicas", label: "Preguntas frecuentes" },
] as const satisfies readonly NavItem[];

/** Grupos del menú lateral del panel, ordenados por el trabajo del día. */
export const ADMIN_NAV_GROUPS = [
  "Ventas",
  "Catálogo",
  "Tienda online",
  "Configuración",
  "Informes",
] as const;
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
  /** Sinónimos para el buscador «Ir a…». */
  keywords: readonly string[];
}

/** Menú lateral del panel administrativo (todas las secciones, sin filtrar por rol). */
export const adminNav = [
  {
    href: "/admin",
    label: "Resumen",
    group: "Ventas",
    icon: "grid",
    section: "resumen",
    keywords: ["inicio", "panel", "dashboard", "hoy"],
  },
  {
    href: "/admin/pedidos",
    label: "Pedidos",
    group: "Ventas",
    icon: "bag",
    section: "pedidos",
    keywords: ["ventas", "órdenes", "compras de clientes", "despachar"],
  },
  {
    href: "/admin/pagos",
    label: "Pagos y conciliación",
    group: "Ventas",
    icon: "card",
    section: "pagos",
    keywords: ["flow", "conciliación", "cobros", "reembolsos"],
  },
  {
    href: "/admin/solicitudes",
    label: "Solicitudes",
    group: "Ventas",
    icon: "mail",
    section: "solicitudes",
    keywords: ["cotización", "garantía", "servicios", "instituciones"],
  },
  {
    href: "/admin/productos",
    label: "Productos",
    group: "Catálogo",
    icon: "box",
    section: "productos",
    keywords: ["catálogo", "fotos", "precios", "muebles"],
  },
  {
    href: "/admin/categorias",
    label: "Categorías",
    group: "Catálogo",
    icon: "grid",
    section: "categorias",
    keywords: ["colores", "menú de la tienda"],
  },
  {
    href: "/admin/inventario",
    label: "Inventario",
    group: "Catálogo",
    icon: "box",
    section: "inventario",
    keywords: ["stock", "existencias", "bodega"],
  },
  {
    href: "/admin/catalogo-externo",
    label: "Catálogo externo",
    group: "Catálogo",
    icon: "box",
    section: "catalogo-externo",
    keywords: ["importar", "proveedores", "junji"],
  },
  {
    href: "/admin/banners",
    label: "Banners",
    group: "Tienda online",
    icon: "image",
    section: "banners",
    keywords: ["anuncios", "portada", "avisos"],
  },
  {
    href: "/admin/trabajos",
    label: "Trabajos realizados",
    group: "Tienda online",
    icon: "image",
    section: "trabajos",
    keywords: ["entregas", "fotos de clientes", "galería"],
  },
  {
    href: "/admin/cupones",
    label: "Cupones",
    group: "Tienda online",
    icon: "tag",
    section: "cupones",
    keywords: ["descuentos", "códigos", "promociones"],
  },
  {
    href: "/admin/apariencia",
    label: "Apariencia de la tienda",
    group: "Tienda online",
    icon: "image",
    section: "apariencia",
    keywords: ["tema", "plantilla", "navidad", "colores de la tienda"],
  },
  {
    href: "/admin/despacho",
    label: "Despacho y retiro",
    group: "Configuración",
    icon: "truck",
    section: "despacho",
    keywords: ["envío", "retiro", "comunas", "tarifas"],
  },
  {
    href: "/admin/compras",
    label: "Compras en línea",
    group: "Configuración",
    icon: "bag",
    section: "compras",
    keywords: ["pausar", "reanudar", "vacaciones", "carrito"],
  },
  {
    href: "/admin/usuarios",
    label: "Usuarios y roles",
    group: "Configuración",
    icon: "users",
    section: "usuarios",
    keywords: ["roles", "permisos", "cuentas", "equipo"],
  },
  {
    href: "/admin/reportes",
    label: "Reportes",
    group: "Informes",
    icon: "chart",
    section: "reportes",
    keywords: ["exportar", "ventas del mes", "excel", "csv"],
  },
  {
    href: "/admin/monitoreo",
    label: "Monitoreo",
    group: "Informes",
    icon: "chart",
    section: "monitoreo",
    keywords: ["visitas", "tráfico", "estadísticas"],
  },
  {
    href: "/admin/correos",
    label: "Correos",
    group: "Informes",
    icon: "mail",
    section: "correos",
    keywords: ["emails", "envíos", "brevo"],
  },
  {
    href: "/admin/suscriptores",
    label: "Suscriptores",
    group: "Informes",
    icon: "users",
    section: "suscriptores",
    keywords: ["newsletter", "boletín"],
  },
  {
    href: "/admin/actividad",
    label: "Historial de actividad",
    group: "Informes",
    icon: "clock",
    section: "actividad",
    keywords: ["historial", "auditoría", "cambios"],
  },
] as const satisfies readonly AdminNavItem[];

/** Acción directa del buscador: lleva a un formulario o a una tarea concreta. */
export interface AdminQuickAction {
  label: string;
  href: Route;
  /** Sección que debe poder ver el rol para ofrecer la acción. */
  section: string;
  keywords: readonly string[];
}

export const adminQuickActions: readonly AdminQuickAction[] = [
  {
    label: "Nuevo producto",
    href: "/admin/productos/nuevo" as Route,
    section: "productos",
    keywords: ["crear producto", "agregar producto", "subir producto"],
  },
  {
    label: "Nueva categoría",
    href: "/admin/categorias#editor" as Route,
    section: "categorias",
    keywords: ["crear categoría", "agregar categoría"],
  },
  {
    label: "Nuevo cupón",
    href: "/admin/cupones#editor" as Route,
    section: "cupones",
    keywords: ["crear cupón", "descuento"],
  },
  {
    label: "Nuevo banner",
    href: "/admin/banners#editor" as Route,
    section: "banners",
    keywords: ["crear banner", "anuncio"],
  },
  {
    label: "Nuevo trabajo realizado",
    href: "/admin/trabajos/nuevo" as Route,
    section: "trabajos",
    keywords: ["subir fotos", "entrega"],
  },
  {
    label: "Nuevo usuario",
    href: "/admin/usuarios#editor" as Route,
    section: "usuarios",
    keywords: ["crear usuario", "invitar"],
  },
  {
    label: "Nueva zona de despacho",
    href: "/admin/despacho#editor" as Route,
    section: "despacho",
    keywords: ["comuna", "tarifa de envío"],
  },
  {
    label: "Pausar o reanudar compras",
    href: "/admin/compras" as Route,
    section: "compras",
    keywords: ["cerrar tienda", "vacaciones"],
  },
  {
    label: "Ajustar stock",
    href: "/admin/inventario" as Route,
    section: "inventario",
    keywords: ["inventario", "existencias"],
  },
  {
    label: "Exportar ventas",
    href: "/admin/reportes" as Route,
    section: "reportes",
    keywords: ["descargar", "excel", "csv"],
  },
];

/**
 * ¿El enlace del menú corresponde a la página actual? El resumen solo en /admin;
 * el resto también en sus subrutas (/admin/pedidos/[id], /admin/productos/nuevo).
 */
export function isActiveAdminHref(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin" || pathname === "/admin/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
