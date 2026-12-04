import "server-only";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";

import { getAdminSession } from "@/features/auth";
import { canAccessSection } from "@/features/users";
import { attemptPanel, isPanelFailure } from "@/shared/lib/panel-errors";

import { STORE_WORKS_TAG, workAdmin } from "../container";
import type { PhotoUploadResult } from "./work-actions";

/*
 * Subida de un video (o una foto) de un trabajo realizado por una ruta de Next
 * y no por una Server Action: las acciones aceptan cuerpos de hasta 3 MB y un
 * video pesa hasta 50 MB. Subir ese tope para todas las acciones dejaría
 * entrar cuerpos grandes también en las de la tienda.
 *
 * La ruta no pasa por el proxy de /admin: aquí se comprueban el origen (una
 * página de otro sitio no puede enviar con la cookie del panel), la sesión y el
 * rol; la API vuelve a autorizar con su CSRF.
 */

const Fields = z.object({ alt: z.string().max(1000) });

const json = (body: PhotoUploadResult, status = 200) => Response.json(body, { status });

/** El envío viene de esta misma página (cabecera Origin igual al host). */
function sameOrigin(request: Request): boolean {
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function uploadWorkMedia(request: Request, workId: string): Promise<Response> {
  if (!sameOrigin(request))
    return json({ ok: false, errors: { form: "Envío no permitido." } }, 403);
  const session = await getAdminSession();
  if (!session) {
    return json({ ok: false, errors: { form: "Tu sesión terminó. Vuelve a ingresar." } }, 401);
  }
  if (!canAccessSection(session.role, "trabajos")) {
    return json(
      {
        ok: false,
        errors: {
          form: "Tu rol no puede modificar trabajos realizados. Ingresa como Administrador.",
        },
      },
      403,
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json(
      { ok: false, errors: { form: "No pudimos leer el archivo. Intenta de nuevo." } },
      400,
    );
  }
  const fields = Fields.safeParse({ alt: form.get("alt") ?? "" });
  const file = form.get("file");
  if (!fields.success) {
    return json({ ok: false, errors: { form: "No pudimos leer el formulario." } }, 400);
  }
  if (!(file instanceof File) || file.size === 0) {
    return json({ ok: false, errors: { file: "Elige una foto o un video." } });
  }

  const result = await attemptPanel(() =>
    workAdmin.addPhoto(workId, { file, alt: fields.data.alt }),
  );
  if (isPanelFailure(result)) return json({ ok: false, errors: { form: result.failed } });
  if (!result.ok) return json({ ok: false, errors: result.errors });

  // El inicio guarda los trabajos 60 s: el cambio se ve de inmediato.
  revalidateTag(STORE_WORKS_TAG, { expire: 0 });
  revalidatePath("/");
  revalidatePath("/admin/trabajos");
  revalidatePath(`/admin/trabajos/${workId}`);
  return json({ ok: true }, 201);
}
