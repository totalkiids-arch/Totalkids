import express, { type RequestHandler } from "express";

import { AppError } from "../lib/errors.js";

/**
 * Callbacks de Flow (SRS 4.4.1 y 4.4.2): son las únicas rutas que aceptan
 * formularios (application/x-www-form-urlencoded) y las únicas exentas de CSRF
 * de sesión. No tienen autoridad para acreditar pagos: solo reciben el token y
 * la API consulta el estado real a Flow (RNF-04, RF-16). Rutas relativas a /api/v1.
 */
export const FLOW_CALLBACK_PATHS = ["/payments/flow/confirm", "/payments/flow/return"] as const;

/** Límite del cuerpo JSON. Las imágenes no viajan como JSON (PR-05). */
export const JSON_BODY_LIMIT = "100kb";

/**
 * Subidas de imágenes del panel (LN-12): fotos de productos y de trabajos
 * realizados, la máscara de color y la foto de la portada, las únicas rutas que aceptan multipart/form-data. El cuerpo lo
 * lee la propia ruta (lib/multipart.ts) con su tope de 2 MB; la protección CSRF
 * no cambia (va en cabecera + cookie).
 */
const IMAGE_UPLOAD_PATHS: readonly (readonly [method: string, path: RegExp])[] = [
  ["POST", /^\/admin\/products\/[^/]+\/images\/?$/],
  ["POST", /^\/admin\/works\/[^/]+\/photos\/?$/],
  // Máscara de color de una foto (PNG generado por el editor del panel).
  ["PUT", /^\/admin\/products\/[^/]+\/images\/[^/]+\/mask\/?$/],
  // Foto de una diapositiva de la portada.
  ["PUT", /^\/admin\/home-slides\/[^/]+\/image\/?$/],
  // Logos de «Nuestros clientes»: alta (nombre + logo) y reemplazo del logo.
  ["POST", /^\/admin\/client-logos\/?$/],
  ["PUT", /^\/admin\/client-logos\/[^/]+\/image\/?$/],
  // PDF de la boleta o factura de un pedido (no es imagen, pero viaja igual).
  ["POST", /^\/admin\/orders\/[^/]+\/document\/?$/],
];

export function isImageUploadPath(method: string, path: string): boolean {
  return IMAGE_UPLOAD_PATHS.some(([m, pattern]) => m === method && pattern.test(path));
}
/** Los callbacks de Flow solo traen `token`. */
export const FORM_BODY_LIMIT = "16kb";

const METHODS_WITH_BODY = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function isFlowCallbackPath(path: string): boolean {
  const normalized = path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
  return (FLOW_CALLBACK_PATHS as readonly string[]).includes(normalized);
}

/** true si la petición declara un cuerpo (Content-Length > 0 o Transfer-Encoding). */
function hasBody(req: Parameters<RequestHandler>[0]): boolean {
  if (req.headers["transfer-encoding"] !== undefined) return true;
  const length = Number(req.headers["content-length"] ?? 0);
  return Number.isFinite(length) && length > 0;
}

/**
 * 415 si un método que modifica trae cuerpo con un Content-Type no permitido:
 * JSON en todas las rutas; formulario solo en los callbacks de Flow; multipart
 * solo en las subidas de imágenes del panel. Un POST sin cuerpo (p. ej. logout) no
 * necesita Content-Type. Montar bajo /api/v1.
 */
export const requireContentType: RequestHandler = (req, _res, next) => {
  if (!METHODS_WITH_BODY.has(req.method) || !hasBody(req)) {
    next();
    return;
  }
  const flow = isFlowCallbackPath(req.path);
  const upload = isImageUploadPath(req.method, req.path);
  const allowed = flow
    ? "application/x-www-form-urlencoded"
    : upload
      ? "multipart/form-data"
      : "application/json";
  if (req.is(allowed)) {
    next();
    return;
  }
  next(
    new AppError(415, "UNSUPPORTED_MEDIA_TYPE", `El cuerpo debe enviarse como ${allowed}`, {
      allowed: [allowed],
    }),
  );
};

/** Parsers de cuerpo de /api/v1: formulario solo en Flow, JSON en el resto. */
export function bodyParsers(): RequestHandler[] {
  const form = express.urlencoded({ extended: false, limit: FORM_BODY_LIMIT });
  const json = express.json({ limit: JSON_BODY_LIMIT });
  return [
    (req, res, next) => (isFlowCallbackPath(req.path) ? form(req, res, next) : next()),
    (req, res, next) => (isFlowCallbackPath(req.path) ? next() : json(req, res, next)),
  ];
}
