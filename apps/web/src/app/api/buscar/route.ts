import { EMPTY_SUGGESTIONS, SUGGEST_MIN_LENGTH, suggestProducts } from "@/features/catalog";

// Ruta BFF del buscador: el navegador pide sugerencias a Next.js y Next.js a la API.
// Si la API no responde, no hay sugerencias: la búsqueda con Enter sigue funcionando.
export async function GET(request: Request): Promise<Response> {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 100);
  if (q.length < SUGGEST_MIN_LENGTH) return Response.json(EMPTY_SUGGESTIONS);
  try {
    return Response.json(await suggestProducts(q));
  } catch {
    return Response.json(EMPTY_SUGGESTIONS, { status: 502 });
  }
}
