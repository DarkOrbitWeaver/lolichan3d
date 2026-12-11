import { describe, it, expect } from "vitest";
import { shapePath } from "../src/engine/stroke-path";
describe("precision drawing", () => {
  it("samples a straight line including endpoints", () => {
    const p = shapePath("line", [0, 0], [20, 10], 2);
    expect(p[0]).toEqual([0, 0]);
    expect(p.at(-1)).toEqual([20, 10]);
    expect(p.every(([x, y]) => Math.abs(y - x / 2) < 0.00001)).toBe(true);
  });
  it("closes rectangle and ellipse", () => {
    for (const t of ["rectangle", "ellipse"] as const) {
      const p = shapePath(t, [0, 0], [20, 10], 2);
      expect(
        Math.hypot(p[0][0] - p.at(-1)![0], p[0][1] - p.at(-1)![1]),
      ).toBeLessThan(0.001);
      expect(p.length).toBeGreaterThan(10);
    }
  });
});
