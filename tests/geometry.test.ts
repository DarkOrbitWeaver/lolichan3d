import { describe, it, expect } from "vitest";
import { geometry } from "../src/engine/geometry";
import { model } from "../src/core/document";
describe("primitive geometry", () => {
  it("gives each cube face a distinct UV chart", () => {
    const g = geometry(model("cube"));
    const uv = g.attributes.uv;
    const centers = g.groups.map((gr) => {
      let u = 0,
        v = 0;
      for (let i = gr.start; i < gr.start + gr.count; i++) {
        u += uv.getX(i);
        v += uv.getY(i);
      }
      return [
        Math.floor((u / gr.count) * 3),
        Math.floor((v / gr.count) * 2),
      ].join(",");
    });
    expect(new Set(centers).size).toBe(6);
    g.dispose();
  });
  it("has real inner and outer bowl surfaces", () => {
    const g = geometry(model("bowl"));
    const p = g.attributes.position;
    const points = [];
    for (let i = 0; i < p.count; i++)
      if (Math.abs(p.getY(i) - 0.15) < 0.0001)
        points.push(Math.hypot(p.getX(i), p.getZ(i)));
    expect(points.some((r) => Math.abs(r - 1) < 0.001)).toBe(true);
    expect(points.some((r) => Math.abs(r - 0.89) < 0.001)).toBe(true);
    g.dispose();
  });
});
