import { NextResponse, type NextRequest } from "next/server";

import { categoryPath } from "@/shared/config/catalog-paths";
import { PANEL_SESSION_COOKIES } from "@/shared/config/panel-cookies";

const CATEGORY_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * URL antigua de una categoría (`/catalogo?categoria=cunas&orden=…`): redirección
 * permanente (308) a `/catalogo/cunas?orden=…`, conservando el resto de la
 * consulta. Va aquí y no en la página porque la tienda transmite en streaming
 * (loading.tsx): desde la página, la redirección ya no puede cambiar el código
 * HTTP y llegaría como un meta refresh. null si no es una URL antigua válida.
 */
export function legacyCategoryRedirect(url: URL): URL | null {
  if (url.pathname !== "/catalogo") return null;
  const slug = url.searchParams.get("categoria");
  if (!slug || slug.length > 80 || !CATEGORY_SLUG.test(slug)) return null;
  const target = new URL(url);
  target.pathname = categoryPath(slug);
  target.searchParams.delete("categoria");
  return target;
}

/**
 * Proxy de Next.js para /admin y para las URLs antiguas de categoría de
 * /catalogo (el resto de la tienda no pasa por aquí).
 *
 * - Sin cookie de sesión del panel, lleva al ingreso sin llamar a la API. Es
 *   solo un atajo: el layout del panel valida la sesión en la API y cada
 *   operación la vuelve a autorizar el backend.
 * - /admin/restablecer lleva un token secreto en la URL: no se manda como
 *   Referer ni se guarda en cachés.
 */
const PUBLIC_PATHS = ["/admin/ingresar", "/admin/restablecer"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/catalogo") {
    const target = legacyCategoryRedirect(request.nextUrl);
    return target ? NextResponse.redirect(target, 308) : NextResponse.next();
  }

  if (pathname === "/admin/restablecer") {
    const response = NextResponse.next();
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
  if (PUBLIC_PATHS.includes(pathname)) return NextResponse.next();

  const hasSession = PANEL_SESSION_COOKIES.some((name) => request.cookies.has(name));
  if (!hasSession) return NextResponse.redirect(new URL("/admin/ingresar", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/catalogo"],
};
