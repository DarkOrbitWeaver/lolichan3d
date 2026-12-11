import * as T from "three";
import { validateMesh, type MeshData } from "../core/mesh-data";
export function encodeMesh(g: T.BufferGeometry): MeshData {
  const position = g.getAttribute("position");
  if (!position) throw Error("Missing vertex positions.");
  const extract = (
    a: T.BufferAttribute | T.InterleavedBufferAttribute,
    components: number,
  ) => {
    const values: number[] = [];
    for (let i = 0; i < a.count; i++) {
      values.push(a.getX(i), a.getY(i));
      if (components === 3) values.push(a.getZ(i));
    }
    return values;
  };
  const normal = g.getAttribute("normal"),
    uv = g.getAttribute("uv");
  const data: MeshData = { positions: extract(position, 3) };
  if (normal) data.normals = extract(normal, 3);
  if (uv) data.uvs = extract(uv, 2);
  if (g.index) data.indices = Array.from(g.index.array);
  validateMesh(data);
  return data;
}
export function decodeMesh(data: MeshData): T.BufferGeometry {
  validateMesh(data);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(data.positions, 3));
  if (data.indices) g.setIndex(data.indices);
  if (data.normals)
    g.setAttribute("normal", new T.Float32BufferAttribute(data.normals, 3));
  else g.computeVertexNormals();
  if (data.uvs) g.setAttribute("uv", new T.Float32BufferAttribute(data.uvs, 2));
  return g;
}
