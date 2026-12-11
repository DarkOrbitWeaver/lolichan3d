/** Renderer-independent triangle mesh storage. No executable Three.js metadata. */
export interface MeshData {
  positions: number[];
  normals?: number[];
  uvs?: number[];
  indices?: number[];
}
export const MAX_VERTICES = 150_000;
export const MAX_INDICES = 450_000;
export function validateMesh(value: unknown): number {
  const mesh = value as MeshData;
  const array = (v: unknown, length: number, max: number) =>
    Array.isArray(v) &&
    v.length === length &&
    v.every(
      (n) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= max,
    );
  if (
    !mesh ||
    !Array.isArray(mesh.positions) ||
    mesh.positions.length % 3 ||
    mesh.positions.length < 9 ||
    mesh.positions.length > MAX_VERTICES * 3 ||
    !array(mesh.positions, mesh.positions.length, 100000)
  )
    throw Error("Invalid mesh positions.");
  const vertices = mesh.positions.length / 3;
  if (mesh.normals !== undefined && !array(mesh.normals, vertices * 3, 2))
    throw Error("Invalid mesh normals.");
  if (mesh.uvs !== undefined && !array(mesh.uvs, vertices * 2, 10000))
    throw Error("Invalid mesh UVs.");
  if (mesh.indices !== undefined) {
    if (
      !Array.isArray(mesh.indices) ||
      mesh.indices.length % 3 ||
      mesh.indices.length > MAX_INDICES ||
      mesh.indices.length < 3 ||
      !mesh.indices.every((i) => Number.isInteger(i) && i >= 0 && i < vertices)
    )
      throw Error("Invalid triangle indices.");
  } else if (vertices % 3) throw Error("Invalid non-indexed triangles.");
  return vertices;
}
