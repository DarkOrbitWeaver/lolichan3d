import * as T from "three";
import {
  model,
  type Model,
  type Vec3,
  type Dab,
  type CameraPose,
} from "../core/document";
import { encodeMesh } from "./mesh-codec";

import { imageDimensions } from "../core/image-data";
export async function importIllustration(
  file: File,
): Promise<NonNullable<Model["image"]>> {
  if (file.size > 12 * 1024 * 1024) throw Error("Image exceeds 12 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer()),
    size = imageDimensions(bytes);
  if (
    !size.width ||
    !size.height ||
    size.width > 8192 ||
    size.height > 8192 ||
    size.width * size.height > 16000000
  )
    throw Error("Image exceeds mobile decoding budget (16 megapixels).");
  const mime = bytes[0] === 137 ? "image/png" : "image/jpeg";
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    if (img.naturalWidth * img.naturalHeight > 16000000)
      throw Error("Image exceeds mobile decoding budget.");
    const factor = Math.min(
      1,
      1024 / Math.max(img.naturalWidth, img.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * factor));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * factor));
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return {
      data: canvas.toDataURL(mime, 0.88),
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function imageRelief(o: Model, depth: number): Promise<Model> {
  if (!o.image) throw Error("Select an imported image first.");
  const img = new Image();
  img.src = o.image.data;
  await img.decode();
  const canvas = document.createElement("canvas");
  const aspect = o.image.width / o.image.height;
  const w = Math.max(2, Math.round(65 * Math.min(1, aspect))),
    h = Math.max(2, Math.round(65 * Math.min(1, 1 / aspect)));
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  const g = new T.PlaneGeometry(2, 2, w - 1, h - 1);
  const pos = g.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const j = i * 4;
    const luminance =
      (0.2126 * pixels[j] + 0.7152 * pixels[j + 1] + 0.0722 * pixels[j + 2]) /
      255;
    pos.setZ(i, luminance * (pixels[j + 3] / 255) * depth);
  }
  g.computeVertexNormals();
  try {
    return { ...o, shape: "mesh", geometry: encodeMesh(g) };
  } finally {
    g.dispose();
  }
}
export function translateStroke(
  dabs: Dab[],
  strokeId: string,
  du: number,
  dv: number,
): Dab[] {
  const selected = dabs.filter((d) => d.strokeId === strokeId);
  if (!selected.length || selected.some((d) => d.erase)) return dabs;
  const minU = Math.min(...selected.map((d) => d.u)),
    maxU = Math.max(...selected.map((d) => d.u)),
    minV = Math.min(...selected.map((d) => d.v)),
    maxV = Math.max(...selected.map((d) => d.v));
  const u = Math.max(-minU, Math.min(1 - maxU, du)),
    v = Math.max(-minV, Math.min(1 - maxV, dv));
  if (!u && !v) return dabs;
  return dabs.map((d) =>
    d.strokeId === strokeId ? { ...d, u: d.u + u, v: d.v + v } : d,
  );
}
export function tubeGeometry(ink: NonNullable<Model["ink"]>): T.BufferGeometry {
  const coords = ink.points.map((p) => new T.Vector3(...p));
  const clean = coords.filter(
    (p, i) => !i || p.distanceToSquared(coords[i - 1]) > 1e-8,
  );
  if (clean.length < 2) throw Error("Draw a longer 3D stroke.");
  const curve = new T.CatmullRomCurve3(clean, false, "centripetal");
  return new T.TubeGeometry(
    curve,
    Math.min(160, Math.max(8, clean.length * 2)),
    ink.radius,
    8,
    false,
  );
}
export function tubeStroke(
  points: Vec3[],
  radius: number,
  color: string,
): Model {
  if (points.length < 2) throw Error("Draw a longer 3D stroke.");
  const origin = new T.Vector3(...points[0]),
    coords = points.map((p) => new T.Vector3(...p).sub(origin));
  const clean = coords.filter(
    (p, i) => !i || p.distanceToSquared(coords[i - 1]) > 1e-8,
  );
  if (clean.length < 2) throw Error("Draw a longer 3D stroke.");
  const o = model("mesh");
  o.name = "3D ink";
  o.position = origin.toArray() as Vec3;
  o.color = color;
  o.ink = { points: clean.map((p) => p.toArray() as Vec3), radius };
  return o;
}
export function interpolatePose(
  a: CameraPose,
  b: CameraPose,
  t: number,
): CameraPose {
  const s = t * t * (3 - 2 * t),
    lerp = (x: number, y: number) => x + (y - x) * s;
  const turn = Math.atan2(
    Math.sin(b.theta - a.theta),
    Math.cos(b.theta - a.theta),
  );
  return {
    target: a.target.map((x, i) => lerp(x, b.target[i])) as Vec3,
    radius: lerp(a.radius, b.radius),
    phi: lerp(a.phi, b.phi),
    theta: a.theta + turn * s,
  };
}
