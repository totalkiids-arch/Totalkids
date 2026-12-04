import "server-only";

import { serverEnv } from "@/shared/config/server-env";
import { panelGet, panelSend, panelSendForm } from "@/shared/infrastructure/panel-api";
import { businessFieldErrors, isPanelApiError } from "@/shared/lib/panel-errors";

import type { WorkAdmin } from "../application/ports";
import {
  isVideoFile,
  MEDIA_FORMAT_NOT_ALLOWED,
  moveItem,
  PHOTO_TOO_LARGE,
  validatePhotoAlt,
  validatePhotoFile,
  validateWork,
  VIDEO_TOO_LARGE,
} from "../domain/work";
import { toAdminPhoto, toAdminWork, toApiWorkBody, toFormErrors, toWorkList } from "./works-api";

/**
 * Trabajos realizados del panel en la API (/admin/works). Las reglas del
 * dominio se aplican antes de llamar (mismos mensajes); la API las vuelve a
 * aplicar, autoriza (solo Administrador) y registra cada cambio.
 */

const enc = encodeURIComponent;
const NOT_FOUND = "Ese trabajo ya no existe. Recarga la página.";
const PHOTO_NOT_FOUND = "Esa foto ya no existe. Recarga la página.";

const api = () => serverEnv.API_URL;

/** 404 (o un id inválido, 422) = ya no existe. */
const isMissing = (error: unknown) =>
  isPanelApiError(error) && (error.kind === "not-found" || error.kind === "validation");

export const apiWorkAdmin: WorkAdmin = {
  async list() {
    return toWorkList(await panelGet("/admin/works"), api());
  },

  async get(id) {
    try {
      return toAdminWork(await panelGet(`/admin/works/${enc(id)}`), api());
    } catch (error) {
      if (isMissing(error)) return null;
      throw error;
    }
  },

  async save(id, input) {
    const result = validateWork(input);
    if (!result.ok) return result;
    try {
      const body = toApiWorkBody(result.draft);
      const response = id
        ? await panelSend(`/admin/works/${enc(id)}`, { method: "PATCH", body })
        : await panelSend("/admin/works", { body });
      return { ok: true, value: toAdminWork(response.body, api()) };
    } catch (error) {
      return { ok: false, errors: toFormErrors(businessFieldErrors(error, NOT_FOUND)) };
    }
  },

  async setActive(id, active) {
    try {
      const response = await panelSend(`/admin/works/${enc(id)}`, {
        method: "PATCH",
        body: { active },
      });
      return toAdminWork(response.body, api());
    } catch (error) {
      if (isMissing(error)) return null;
      throw error;
    }
  },

  async move(id, direction) {
    const works = await apiWorkAdmin.list();
    const workIds = moveItem(
      works.map((w) => w.id),
      id,
      direction,
    );
    if (!workIds) return false;
    try {
      await panelSend("/admin/works/order", { method: "PUT", body: { workIds } });
      return true;
    } catch (error) {
      // Otro cambio se cruzó (se agregó o eliminó un trabajo): no se mueve.
      if (isMissing(error)) return false;
      throw error;
    }
  },

  async remove(id) {
    try {
      await panelSend(`/admin/works/${enc(id)}`, { method: "DELETE" });
      return true;
    } catch (error) {
      if (isMissing(error)) return false;
      throw error;
    }
  },

  async addPhoto(workId, { file, alt }) {
    const fileError = validatePhotoFile(file);
    const altError = validatePhotoAlt(alt);
    if (fileError || altError) {
      return {
        ok: false,
        errors: {
          ...(fileError ? { file: fileError } : {}),
          ...(altError ? { alt: altError } : {}),
        },
      };
    }
    const form = new FormData();
    form.set("file", file, file.name);
    form.set("alt", alt.trim());
    try {
      const response = await panelSendForm(`/admin/works/${enc(workId)}/photos`, form);
      return { ok: true, value: toAdminPhoto(response.body, api()) };
    } catch (error) {
      if (isPanelApiError(error) && error.status === 413) {
        return {
          ok: false,
          errors: { file: isVideoFile(file) ? VIDEO_TOO_LARGE : PHOTO_TOO_LARGE },
        };
      }
      if (isPanelApiError(error) && error.status === 415) {
        return { ok: false, errors: { file: MEDIA_FORMAT_NOT_ALLOWED } };
      }
      return { ok: false, errors: businessFieldErrors(error, NOT_FOUND) };
    }
  },

  async updatePhotoAlt(workId, photoId, alt) {
    const altError = validatePhotoAlt(alt);
    if (altError) return { ok: false, errors: { alt: altError } };
    try {
      const response = await panelSend(`/admin/works/${enc(workId)}/photos/${enc(photoId)}`, {
        method: "PATCH",
        body: { alt: alt.trim() },
      });
      return { ok: true, value: toAdminPhoto(response.body, api()) };
    } catch (error) {
      return { ok: false, errors: businessFieldErrors(error, PHOTO_NOT_FOUND) };
    }
  },

  async movePhoto(workId, photoId, direction) {
    const work = await apiWorkAdmin.get(workId);
    if (!work) return false;
    const photoIds = moveItem(
      work.photos.map((p) => p.id),
      photoId,
      direction,
    );
    if (!photoIds) return false;
    try {
      await panelSend(`/admin/works/${enc(workId)}/photos/order`, {
        method: "PUT",
        body: { photoIds },
      });
      return true;
    } catch (error) {
      if (isMissing(error)) return false;
      throw error;
    }
  },

  async removePhoto(workId, photoId) {
    try {
      await panelSend(`/admin/works/${enc(workId)}/photos/${enc(photoId)}`, { method: "DELETE" });
      return true;
    } catch (error) {
      if (isMissing(error)) return false;
      throw error;
    }
  },
};
