import { describe, expect, it } from "vitest";

import { HOME_WORKS_LIMIT } from "../domain/work";
import {
  photoSrc,
  toAdminWork,
  toApiWorkBody,
  toFormErrors,
  toStoreWorks,
  toWorkList,
} from "./works-api";

const API = "http://localhost:4000";
const ID = "0195f3a0-7c1e-7d2a-9b44-2f1c3a5d6e70";

const photo = (n: number) => ({
  id: `p${String(n)}`,
  kind: "image",
  url: `${API}/uploads/works/${String(n)}.webp`,
  alt: `Foto ${String(n)}`,
  width: 1200,
  height: 900,
});

const apiWork = {
  id: ID,
  title: "Sala cuna Los Pinos",
  description: null,
  commune: "Temuco",
  sortOrder: 2,
  active: true,
  visible: true,
  photoCount: 1,
  photos: [photo(1)],
  createdAt: "2026-12-01T12:00:00.000Z",
  updatedAt: "2026-12-01T12:00:00.000Z",
};

describe("photoSrc", () => {
  it("las fotos de la API pasan a /uploads de Next (optimizables); otras quedan igual", () => {
    expect(photoSrc(`${API}/uploads/works/a.webp`, API)).toBe("/uploads/works/a.webp");
    expect(photoSrc(`${API}/uploads/works/a.webp`, `${API}/`)).toBe("/uploads/works/a.webp");
    expect(photoSrc("https://cdn.example.com/a.webp", API)).toBe("https://cdn.example.com/a.webp");
  });
});

describe("panel", () => {
  it("traduce trabajos y fotos", () => {
    expect(toAdminWork(apiWork, API)).toEqual({
      id: ID,
      title: "Sala cuna Los Pinos",
      description: null,
      commune: "Temuco",
      order: 2,
      active: true,
      visible: true,
      photos: [
        {
          id: "p1",
          kind: "image",
          src: "/uploads/works/1.webp",
          alt: "Foto 1",
          width: 1200,
          height: 900,
        },
      ],
    });
    expect(toWorkList({ items: [apiWork] }, API)).toHaveLength(1);
  });

  it("un cuerpo inesperado cuenta como API no disponible", () => {
    expect(() => toWorkList({ nope: true }, API)).toThrow();
  });

  it("arma el cuerpo de la API y traduce sortOrder a order en los errores", () => {
    expect(
      toApiWorkBody({ title: "T", description: null, commune: "Angol", order: 3, active: false }),
    ).toEqual({ title: "T", description: null, commune: "Angol", sortOrder: 3, active: false });
    expect(toFormErrors({ sortOrder: "x", title: "y" })).toEqual({ order: "x", title: "y" });
  });
});

describe("toStoreWorks", () => {
  const item = (
    id: string,
    photos: {
      id: string;
      kind: string;
      url: string;
      alt: string;
      width: number | null;
      height: number | null;
    }[] = [photo(1)],
  ) => ({
    id,
    title: id,
    description: null,
    commune: null,
    photos: photos.map(({ id: _id, ...p }) => p),
  });

  it("los videos conservan su tipo y su URL local", () => {
    const video = {
      ...photo(2),
      kind: "video",
      url: `${API}/uploads/works/2.mp4`,
      width: null,
      height: null,
    };
    const [work] = toStoreWorks({ items: [item("v", [video])] }, API, 6);
    expect(work?.photos[0]).toEqual({
      kind: "video",
      src: "/uploads/works/2.mp4",
      alt: "Foto 2",
      width: null,
      height: null,
    });
  });

  it("como máximo el límite, en orden y sin trabajos sin fotos", () => {
    const body = {
      items: [item("a"), item("vacío", []), ...["b", "c", "d", "e"].map((id) => item(id))],
    };
    const works = toStoreWorks(body, API, HOME_WORKS_LIMIT);
    expect(works.map((w) => w.id)).toEqual(["a", "b", "c"]);
    expect(works[0]?.photos[0]).toEqual({
      kind: "image",
      src: "/uploads/works/1.webp",
      alt: "Foto 1",
      width: 1200,
      height: 900,
    });
  });

  it("un cuerpo inesperado da una lista vacía (el inicio sigue funcionando)", () => {
    expect(toStoreWorks(null, API, HOME_WORKS_LIMIT)).toEqual([]);
    expect(toStoreWorks({ items: [{ id: 1 }] }, API, HOME_WORKS_LIMIT)).toEqual([]);
  });
});
