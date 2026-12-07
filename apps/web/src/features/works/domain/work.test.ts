import { describe, expect, it } from "vitest";

import {
  moveItem,
  photosLeft,
  PUBLISH_NOTICE,
  validatePhotoAlt,
  validatePhotoFile,
  validateWork,
  workCover,
  workMediaLabels,
  workStatus,
} from "./work";

const input = {
  title: "Sala cuna Los Pinos",
  description: "",
  commune: "Temuco",
  order: "1",
  active: true,
};

describe("validateWork", () => {
  it("colapsa espacios y deja null la descripción y la comuna vacías", () => {
    expect(
      validateWork({ ...input, title: "  Jardín   Rayito ", commune: "   ", description: " " }),
    ).toEqual({
      ok: true,
      draft: { title: "Jardín Rayito", description: null, commune: null, order: 1, active: true },
    });
  });

  it("mismos mensajes que la API, por campo", () => {
    const result = validateWork({
      title: "",
      description: "d".repeat(301),
      commune: "c".repeat(61),
      order: "100",
      active: false,
    });
    expect(result).toEqual({
      ok: false,
      errors: {
        title: "Escribe el título del trabajo.",
        description: "Usa 300 caracteres o menos.",
        commune: "Usa 60 caracteres o menos.",
        order: "El orden debe ser un número entero entre 1 y 99.",
      },
    });
    expect(validateWork({ ...input, title: "t".repeat(81) })).toMatchObject({
      errors: { title: "Usa 80 caracteres o menos." },
    });
    expect(validateWork({ ...input, order: "1.5" })).toMatchObject({ ok: false });
    expect(validateWork({ ...input, order: "0" })).toMatchObject({ ok: false });
  });
});

describe("fotos", () => {
  it("acepta JPG, PNG y WebP de hasta 2 MB", () => {
    expect(validatePhotoFile({ type: "image/webp", size: 1000 })).toBeNull();
    expect(validatePhotoFile({ type: "image/gif", size: 1000 })).toBe(
      "Formato no permitido: usa una foto JPG, PNG o WebP o un video MP4, MOV o WebM.",
    );
    expect(validatePhotoFile({ type: "image/png", size: 0 })).toBe("El archivo está vacío.");
    expect(validatePhotoFile({ type: "image/jpeg", size: 2 * 1024 * 1024 + 1 })).toBe(
      "La imagen pesa más de 2 MB. Usa una más liviana.",
    );
  });

  it("acepta videos MP4, MOV y WebM de hasta 50 MB", () => {
    const MB = 1024 * 1024;
    expect(validatePhotoFile({ type: "video/mp4", size: 30 * MB })).toBeNull();
    expect(validatePhotoFile({ type: "video/quicktime", size: 5 * MB })).toBeNull();
    expect(validatePhotoFile({ type: "video/webm", size: 50 * MB })).toBeNull();
    expect(validatePhotoFile({ type: "video/mp4", size: 50 * MB + 1 })).toBe(
      "El video pesa más de 50 MB. Usa uno más corto o más liviano.",
    );
    expect(validatePhotoFile({ type: "video/x-msvideo", size: MB })).toMatch(
      /^Formato no permitido/,
    );
  });

  it("el texto alternativo es obligatorio y de hasta 160 caracteres", () => {
    expect(validatePhotoAlt(" ")).toBe("Describe la foto para quien no puede verla.");
    expect(validatePhotoAlt("a".repeat(161))).toBe(
      "La descripción admite como máximo 160 caracteres.",
    );
    expect(validatePhotoAlt("Sala con cunas")).toBeNull();
  });

  it("cupo de 8 fotos", () => {
    const photo = {
      id: "1",
      kind: "image" as const,
      src: "/a.webp",
      alt: "a",
      width: null,
      height: null,
    };
    expect(photosLeft({ photos: [] })).toBe(8);
    expect(photosLeft({ photos: Array.from({ length: 8 }, () => photo) })).toBe(0);
  });

  it("el aviso de permisos es el texto pedido por el cliente", () => {
    expect(PUBLISH_NOTICE).toBe(
      "Antes de publicar, asegúrate de tener permiso para mostrar el lugar y de que no se vean caras de niños sin autorización de sus apoderados.",
    );
  });
});

describe("workStatus", () => {
  it("visible solo si está activo y tiene fotos", () => {
    const photo = {
      id: "1",
      kind: "image" as const,
      src: "/a.webp",
      alt: "a",
      width: null,
      height: null,
    };
    expect(workStatus({ active: true, photos: [photo] })).toBe("visible");
    expect(workStatus({ active: true, photos: [] })).toBe("no-photos");
    expect(workStatus({ active: false, photos: [photo] })).toBe("inactive");
  });
});

describe("moveItem", () => {
  it("intercambia con el vecino y no pasa de los bordes", () => {
    expect(moveItem(["a", "b", "c"], "b", "up")).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b", "c"], "b", "down")).toEqual(["a", "c", "b"]);
    expect(moveItem(["a", "b"], "a", "up")).toBeNull();
    expect(moveItem(["a", "b"], "b", "down")).toBeNull();
    expect(moveItem(["a"], "x", "up")).toBeNull();
  });
});

describe("portada y textos con videos", () => {
  const image = { kind: "image" as const, src: "/a.jpg" };
  const video = { kind: "video" as const, src: "/b.mp4" };

  it("la portada es la primera foto aunque antes haya un video", () => {
    expect(workCover([video, image])).toBe(image);
  });

  it("si solo hay videos la portada es el primero; sin nada, no hay portada", () => {
    expect(workCover([video])).toBe(video);
    expect(workCover([])).toBeUndefined();
  });

  it("el botón nombra lo que abre y cuenta fotos y videos", () => {
    expect(workMediaLabels([image])).toEqual({ label: "Ver fotos", count: "1 foto" });
    expect(workMediaLabels([image, image])).toEqual({ label: "Ver fotos", count: "2 fotos" });
    expect(workMediaLabels([video])).toEqual({ label: "Ver video", count: "1 video" });
    expect(workMediaLabels([video, video])).toEqual({ label: "Ver videos", count: "2 videos" });
    expect(workMediaLabels([image, image, video])).toEqual({
      label: "Ver fotos y videos",
      count: "2 fotos y 1 video",
    });
  });
});
