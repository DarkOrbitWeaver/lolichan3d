import { encodeMesh } from "./mesh-codec";
import * as T from "three";
import { model, type Model } from "../core/document";
export async function importModel(file: File): Promise<Model[]> {
  if (file.size > 20 * 1024 * 1024)
    throw Error("Model exceeds 20 MB import limit.");
  let root: T.Object3D;
  if (/\.glb$/i.test(file.name)) {
    const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
    const b = await file.arrayBuffer();
    const view = new DataView(b);
    if (b.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67)
      throw Error("Invalid GLB");
    const jsonSize = view.getUint32(12, true);
    if (jsonSize > b.byteLength - 20) throw Error("Invalid GLB chunk");
    const json = JSON.parse(
      new TextDecoder().decode(new Uint8Array(b, 20, jsonSize)),
    );
    if (
      [...(json.buffers ?? []), ...(json.images ?? [])].some(
        (x: { uri?: string }) => x.uri && !x.uri.startsWith("data:"),
      )
    )
      throw Error("External model resources are not supported.");
    root = (await new GLTFLoader().parseAsync(b, "")).scene;
  } else if (/\.obj$/i.test(file.name)) {
    const { OBJLoader } = await import("three/addons/loaders/OBJLoader.js");
    root = new OBJLoader().parse(await file.text());
  } else throw Error("Choose a self-contained GLB or OBJ model.");
  root.updateMatrixWorld(true);
  const result: Model[] = [];
  let total = 0;
  root.traverse((n) => {
    if (!(n instanceof T.Mesh) || !n.geometry?.attributes.position) return;
    if (n instanceof T.SkinnedMesh)
      throw Error("Skinned models are not supported yet.");
    const g = n.geometry.clone();
    try {
      total += g.attributes.position.count;
      if (total > 150000 || result.length >= 32)
        throw Error("Imported geometry exceeds mobile budget.");
      g.applyMatrix4(n.matrixWorld);
      const o = model("mesh");
      o.name = n.name || file.name;
      o.geometry = encodeMesh(g);
      const mat = Array.isArray(n.material) ? n.material[0] : n.material;
      if (mat && "color" in mat && mat.color instanceof T.Color)
        o.color = "#" + mat.color.getHexString();
      result.push(o);
    } finally {
      g.dispose();
    }
  });
  if (!result.length) throw Error("No editable meshes found.");
  return result;
}
export async function exportGLB(group: T.Group) {
  const { GLTFExporter } =
    await import("three/addons/exporters/GLTFExporter.js");
  return new Blob(
    [
      (await new GLTFExporter().parseAsync(group, {
        binary: true,
        onlyVisible: true,
      })) as ArrayBuffer,
    ],
    { type: "model/gltf-binary" },
  );
}
