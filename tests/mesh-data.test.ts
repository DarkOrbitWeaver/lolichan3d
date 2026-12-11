import { describe, it, expect } from "vitest";
import { validateMesh } from "../src/core/mesh-data";
import { encodeMesh, decodeMesh } from "../src/engine/mesh-codec";
import * as T from "three";
describe("mesh serialization", () => {
  it("rejects invalid indices", () => {
    expect(() =>
      validateMesh({
        positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
        indices: [0, 1, 5],
      }),
    ).toThrow();
  });
  it("round trips indexed positions and UVs", () => {
    const g = new T.SphereGeometry(1, 16, 12);
    const data = encodeMesh(g);
    const copy = decodeMesh(data);
    expect(Array.from(copy.attributes.position.array)).toEqual(
      Array.from(g.attributes.position.array),
    );
    expect(Array.from(copy.attributes.uv.array)).toEqual(
      Array.from(g.attributes.uv.array),
    );
    expect(Array.from(copy.index!.array)).toEqual(Array.from(g.index!.array));
    g.dispose();
    copy.dispose();
  });
});
