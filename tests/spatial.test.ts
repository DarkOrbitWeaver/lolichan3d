import { describe, it, expect } from "vitest";
import { freshSketch, validate, type Dab } from "../src/core/document";
import { imageDimensions, validateImage } from "../src/core/image-data";
import {
  translateStroke,
  tubeStroke,
  tubeGeometry,
  interpolatePose,
} from "../src/engine/spatial";
describe("spatial editing", () => {
  it("moves only the selected stroke and clamps the entire group without distortion", () => {
    const dab: Dab = {
      u: 0.8,
      v: 0.3,
      size: 0.02,
      color: "#123456",
      opacity: 1,
      erase: false,
      strokeId: "one",
    };
    const d = [dab, { ...dab, u: 0.9 }, { ...dab, strokeId: "two" }];
    const moved = translateStroke(d, "one", 0.5, 0.1);
    expect(moved[1].u).toBe(1);
    expect(moved[0].u).toBeCloseTo(0.9);
    expect(moved[2]).toBe(d[2]);
    expect(d[0].u).toBe(0.8);
  });
  it("creates genuine nonplanar indexed tube geometry", () => {
    const o = tubeStroke(
      [
        [0, 0, 0],
        [0.5, 0.3, 0.7],
        [1, 0, 1.2],
      ],
      0.025,
      "#abcdef",
    );
    const g = tubeGeometry(o.ink!);
    expect(g.index!.count).toBeGreaterThan(100);
    expect(Math.max(...o.ink!.points.map((p) => p[2]))).toBeGreaterThan(1);
    expect(validate({ ...freshSketch(), objects: [o] }).objects[0]).toBe(o);
    g.dispose();
  });
  it("uses the shortest camera orbit and interpolates depth", () => {
    const a = {
      target: [0, 0, 0] as [number, number, number],
      radius: 4,
      phi: 1,
      theta: Math.PI - 0.1,
    };
    const b = { ...a, radius: 8, theta: -Math.PI + 0.1 };
    const middle = interpolatePose(a, b, 0.5);
    expect(middle.theta).toBeCloseTo(Math.PI);
    expect(middle.radius).toBe(6);
  });
  it("rejects malformed or oversized declared image dimensions", () => {
    const bytes = new Uint8Array(24),
      v = new DataView(bytes.buffer);
    v.setUint32(0, 0x89504e47);
    v.setUint32(4, 0x0d0a1a0a);
    v.setUint32(12, 0x49484452);
    v.setUint32(16, 8192);
    v.setUint32(20, 8192);
    expect(imageDimensions(bytes).width).toBe(8192);
    expect(() =>
      validateImage({
        width: 1,
        height: 1,
        data: "data:image/png;base64," + btoa(String.fromCharCode(...bytes)),
      }),
    ).toThrow();
    expect(() => imageDimensions(new Uint8Array(12))).toThrow();
  });
  it("accepts legacy projects and rejects malformed camera state", () => {
    expect(validate(freshSketch()).version).toBe(1);
    expect(() =>
      validate({
        ...freshSketch(),
        bookmarks: [
          {
            id: "x",
            name: "bad",
            target: [0, 0, 0],
            radius: 0,
            phi: 0,
            theta: 0,
          },
        ],
      }),
    ).toThrow();
  });
});
