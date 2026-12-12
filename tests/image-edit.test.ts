import { describe, it, expect } from "vitest";
import {
  freshSketch,
  validate,
  type ImageAdjustment,
} from "../src/core/document";
import {
  filterString,
  warpGeometry,
  DEFAULT_WARP,
} from "../src/engine/image-edit";

function png(width = 2, height = 2) {
  const bytes = new Uint8Array(24),
    v = new DataView(bytes.buffer);
  v.setUint32(0, 0x89504e47);
  v.setUint32(4, 0x0d0a1a0a);
  v.setUint32(12, 0x49484452);
  v.setUint32(16, width);
  v.setUint32(20, height);
  return "data:image/png;base64," + btoa(String.fromCharCode(...bytes));
}
describe("non-destructive image editing", () => {
  it("validates crop, masks, selection, warp and adjustment stack while keeping version 1 compatibility", () => {
    const p = freshSketch(),
      o = p.objects[0];
    o.image = {
      data: png(),
      width: 2,
      height: 2,
      edit: {
        crop: [0.1, 0.1, 0.8, 0.8],
        straighten: 4,
        opacity: 0.8,
        mask: [{ u: 0.5, v: 0.5, size: 0.1, opacity: 1, reveal: false }],
        clip: [
          [0.1, 0.1],
          [0.9, 0.1],
          [0.5, 0.9],
        ],
        holes: [
          [
            [0.4, 0.4],
            [0.6, 0.4],
            [0.5, 0.6],
          ],
        ],
        warp: [
          [0.05, 0.95],
          [0.95, 1],
          [1, 0.05],
          [0, 0],
        ],
        adjustments: [{ id: "a", kind: "contrast", value: 15, enabled: true }],
      },
    };
    o.layers[0].blend = "multiply";
    expect(validate(p)).toBe(p);
    expect(validate(freshSketch()).version).toBe(1);
  });
  it("rejects malformed crop and excessive mask payloads", () => {
    const p = freshSketch(),
      o = p.objects[0];
    o.image = {
      data: png(),
      width: 2,
      height: 2,
      edit: { crop: [0.8, 0, 0.4, 1] },
    };
    expect(() => validate(p)).toThrow(/crop/i);
    o.image.edit = {
      mask: Array.from({ length: 20001 }, () => ({
        u: 0.5,
        v: 0.5,
        size: 0.1,
        opacity: 1,
        reveal: false,
      })),
    };
    expect(() => validate(p)).toThrow(/mask/i);
  });
  it("builds ordered CSS filter stacks and a four-corner warped mesh", () => {
    const a: ImageAdjustment[] = [
      { id: "1", kind: "brightness", value: 10, enabled: true },
      { id: "2", kind: "hue", value: 30, enabled: false },
      { id: "3", kind: "sepia", value: 50, enabled: true },
    ];
    expect(filterString(a)).toBe("brightness(110%) sepia(50%)");
    const g = warpGeometry({
      warp: [
        [0, 1],
        [1.1, 0.9],
        [0.9, 0],
        [0.1, 0.05],
      ],
    });
    expect(g.getAttribute("position").count).toBe(4);
    expect(g.index?.count).toBe(6);
    g.dispose();
    const base = warpGeometry({ warp: DEFAULT_WARP });
    expect(Array.from(base.getAttribute("position").array)).toEqual([
      -1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0,
    ]);
    base.dispose();
  });
});
