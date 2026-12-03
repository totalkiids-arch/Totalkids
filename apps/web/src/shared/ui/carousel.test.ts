import { describe, expect, it } from "vitest";

import { isNearSlide } from "./carousel";

const nearOf = (index: number, count: number) =>
  Array.from({ length: count }, (_, i) => i).filter((i) => isNearSlide(i, index, count));

describe("isNearSlide", () => {
  it("la activa y la siguiente; la anterior no (al abrir no compite con el LCP)", () => {
    expect(nearOf(0, 8)).toEqual([0, 1]);
    expect(nearOf(4, 8)).toEqual([4, 5]);
  });

  it("desde la última, la siguiente es la primera", () => {
    expect(nearOf(7, 8)).toEqual([0, 7]);
  });

  it("con una sola diapositiva, esa; sin diapositivas, ninguna", () => {
    expect(nearOf(0, 1)).toEqual([0]);
    expect(isNearSlide(0, 0, 0)).toBe(false);
  });
});
