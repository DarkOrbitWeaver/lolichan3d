import { tubeGeometry } from "./spatial";
import { warpGeometry } from "./image-edit";
import { decodeMesh } from "./mesh-codec";
import * as T from "three";
import type { Model } from "../core/document";
// Primitive groups use distinct UV charts so a mark on one cube face does not
// automatically appear on every other face. Seam projection remains a later step.
function atlas(
  source: T.BufferGeometry,
  columns: number,
  rows: number,
): T.BufferGeometry {
  const g = source.index ? source.toNonIndexed() : source;
  if (g !== source) source.dispose();
  const uv = g.getAttribute("uv");
  for (const [i, group] of g.groups.entries()) {
    const x = i % columns,
      y = Math.floor(i / columns);
    for (let n = group.start; n < group.start + group.count; n++)
      uv.setXY(n, (uv.getX(n) + x) / columns, (uv.getY(n) + y) / rows);
  }
  uv.needsUpdate = true;
  return g;
}
export function geometry(o: Model): T.BufferGeometry {
  if (o.ink) return tubeGeometry(o.ink);
  if (o.geometry) return decodeMesh(o.geometry);
  switch (o.shape) {
    case "sphere":
      return new T.SphereGeometry(1, 48, 32);
    case "cube":
      return atlas(new T.BoxGeometry(1.7, 1.7, 1.7), 3, 2);
    case "cylinder":
      return atlas(new T.CylinderGeometry(0.8, 0.8, 1.8, 48), 3, 1);
    case "cone":
      return atlas(new T.ConeGeometry(1, 1.9, 48), 2, 1);
    case "torus":
      return new T.TorusGeometry(0.8, 0.28, 24, 64);
    case "sketch":
    case "plane":
      return o.image ? warpGeometry(o.image.edit) : new T.PlaneGeometry(2, 2);
    case "bowl":
      return new T.LatheGeometry(
        [
          new T.Vector2(0, -0.8),
          new T.Vector2(0.45, -0.8),
          new T.Vector2(0.82, -0.5),
          new T.Vector2(1, 0.15),
          new T.Vector2(0.89, 0.15),
          new T.Vector2(0.72, -0.42),
          new T.Vector2(0.4, -0.66),
          new T.Vector2(0, -0.66),
        ],
        64,
      );
    case "mesh":
      throw Error("Missing mesh geometry.");
  }
}
