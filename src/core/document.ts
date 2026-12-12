import { validateImage } from "./image-data";
import { validateMesh, MAX_VERTICES, type MeshData } from "./mesh-data";
export type Vec3 = [number, number, number];
export type Shape =
  | "sphere"
  | "cube"
  | "cylinder"
  | "cone"
  | "torus"
  | "plane"
  | "sketch"
  | "bowl"
  | "mesh";
export interface Dab {
  u: number;
  v: number;
  size: number;
  color: string;
  opacity: number;
  erase: boolean;
  strokeId?: string;
}
export type BlendMode =
  "normal" | "multiply" | "screen" | "overlay" | "soft-light";
export interface Layer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  locked: boolean;
  blend?: BlendMode;
  dabs: Dab[];
}
export type ImagePoint = [number, number];
export interface ImageMaskMark {
  u: number;
  v: number;
  size: number;
  opacity: number;
  reveal: boolean;
}
export type AdjustmentKind =
  | "brightness"
  | "contrast"
  | "saturation"
  | "hue"
  | "blur"
  | "grayscale"
  | "sepia";
export interface ImageAdjustment {
  id: string;
  kind: AdjustmentKind;
  value: number;
  enabled: boolean;
}
export interface ImageEdit {
  crop?: [number, number, number, number];
  straighten?: number;
  opacity?: number;
  mask?: ImageMaskMark[];
  clip?: ImagePoint[];
  holes?: ImagePoint[][];
  warp?: [ImagePoint, ImagePoint, ImagePoint, ImagePoint];
  adjustments?: ImageAdjustment[];
}
export interface Model {
  id: string;
  name: string;
  shape: Shape;
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
  color: string;
  visible: boolean;
  layers: Layer[];
  geometry?: MeshData;
  ink?: { points: Vec3[]; radius: number };
  image?: { data: string; width: number; height: number; edit?: ImageEdit };
}
export interface CameraPose {
  target: Vec3;
  radius: number;
  phi: number;
  theta: number;
}
export interface CameraBookmark extends CameraPose {
  id: string;
  name: string;
}
export interface Project {
  version: 1;
  name: string;
  objects: Model[];
  bookmarks?: CameraBookmark[];
}
export const id = () => crypto.randomUUID();
export const layer = (name = "Paint layer"): Layer => ({
  id: id(),
  name,
  visible: true,
  opacity: 1,
  locked: false,
  dabs: [],
});
export function model(shape: Shape): Model {
  return {
    id: id(),
    name: shape[0].toUpperCase() + shape.slice(1),
    shape,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: "#92a7c7",
    visible: true,
    layers: [layer()],
  };
}
export function fresh(): Project {
  return { version: 1, name: "Untitled artwork", objects: [model("sphere")] };
}
export function freshSketch(aspect = 1): Project {
  const canvas = model("sketch");
  canvas.name = "Canvas 1";
  const extent = Math.min(45, 2.15 * Math.max(1, aspect));
  canvas.scale = [extent, extent, extent];
  canvas.layers[0].name = "Ink";
  return { version: 1, name: "Untitled sketch", objects: [canvas] };
}
export function validate(value: unknown): Project {
  const p = value as Project;
  const finite = (v: unknown) => typeof v === "number" && Number.isFinite(v);
  const vector = (v: unknown) =>
    Array.isArray(v) && v.length === 3 && v.every(finite);
  const color = (v: unknown) =>
    typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
  if (
    !p ||
    p.version !== 1 ||
    typeof p.name !== "string" ||
    !Array.isArray(p.objects) ||
    p.objects.length > 160
  )
    throw Error("Unsupported or oversized project.");
  if (
    p.bookmarks !== undefined &&
    (!Array.isArray(p.bookmarks) ||
      p.bookmarks.length > 24 ||
      p.bookmarks.some(
        (b) =>
          !b ||
          typeof b.id !== "string" ||
          typeof b.name !== "string" ||
          !vector(b.target) ||
          b.target.some((n) => Math.abs(n) > 1000) ||
          !finite(b.radius) ||
          b.radius < 0.35 ||
          b.radius > 65 ||
          !finite(b.phi) ||
          b.phi < 0 ||
          b.phi > Math.PI ||
          !finite(b.theta) ||
          Math.abs(b.theta) > 100000,
      ))
  )
    throw Error("Invalid camera bookmarks.");
  const ids = new Set<string>();
  let imageBytes = 0;
  let regular = 0,
    inkCount = 0,
    inkPoints = 0;
  let dabs = 0;
  let vertices = 0;
  let paintedLayers = 0;
  for (const o of p.objects) {
    if (
      !o ||
      typeof o.id !== "string" ||
      ids.has(o.id) ||
      typeof o.name !== "string" ||
      ![
        "sphere",
        "cube",
        "cylinder",
        "cone",
        "torus",
        "plane",
        "sketch",
        "bowl",
        "mesh",
      ].includes(o.shape) ||
      !vector(o.position) ||
      !vector(o.rotation) ||
      !vector(o.scale) ||
      o.scale.some((x) => x <= 0 || x > 50) ||
      !color(o.color) ||
      typeof o.visible !== "boolean" ||
      !Array.isArray(o.layers) ||
      o.layers.length > 8
    )
      throw Error("Invalid object.");
    ids.add(o.id);
    if (o.ink !== undefined) {
      const ink = o.ink;
      if (
        o.shape !== "mesh" ||
        o.geometry ||
        o.image ||
        !ink ||
        !Array.isArray(ink.points) ||
        ink.points.length < 2 ||
        ink.points.length > 256 ||
        ink.points.some(
          (p) => !vector(p) || p.some((n) => Math.abs(n) > 200),
        ) ||
        !finite(ink.radius) ||
        ink.radius < 0.001 ||
        ink.radius > 2
      )
        throw Error("Invalid 3D ink path.");
      inkPoints += ink.points.length;
      if (++inkCount > 128 || inkPoints > 16384)
        throw Error("3D ink budget exceeded.");
    } else if (++regular > 32) throw Error("Scene object budget exceeded.");
    if (o.image !== undefined) {
      validateImage(o.image);
      const e = o.image.edit;
      if (e !== undefined) {
        const point = (p: unknown) =>
          Array.isArray(p) &&
          p.length === 2 &&
          p.every(finite) &&
          p.every((n) => n >= -0.75 && n <= 1.75);
        if (!e || typeof e !== "object") throw Error("Invalid image edit.");
        if (
          e.crop !== undefined &&
          (!Array.isArray(e.crop) ||
            e.crop.length !== 4 ||
            !e.crop.every(finite) ||
            e.crop[0] < 0 ||
            e.crop[1] < 0 ||
            e.crop[2] <= 0 ||
            e.crop[3] <= 0 ||
            e.crop[0] + e.crop[2] > 1.00001 ||
            e.crop[1] + e.crop[3] > 1.00001)
        )
          throw Error("Invalid image crop.");
        if (
          e.straighten !== undefined &&
          (!finite(e.straighten) || Math.abs(e.straighten) > 45)
        )
          throw Error("Invalid image straighten angle.");
        if (
          e.opacity !== undefined &&
          (!finite(e.opacity) || e.opacity < 0 || e.opacity > 1)
        )
          throw Error("Invalid image opacity.");
        if (
          e.mask !== undefined &&
          (!Array.isArray(e.mask) ||
            e.mask.length > 20000 ||
            e.mask.some(
              (m) =>
                !m ||
                !finite(m.u) ||
                !finite(m.v) ||
                m.u < 0 ||
                m.u > 1 ||
                m.v < 0 ||
                m.v > 1 ||
                !finite(m.size) ||
                m.size <= 0 ||
                m.size > 0.5 ||
                !finite(m.opacity) ||
                m.opacity < 0 ||
                m.opacity > 1 ||
                typeof m.reveal !== "boolean",
            ))
        )
          throw Error("Invalid image mask.");
        if (
          e.clip !== undefined &&
          (!Array.isArray(e.clip) ||
            e.clip.length < 3 ||
            e.clip.length > 256 ||
            e.clip.some((p) => !point(p)))
        )
          throw Error("Invalid image selection.");
        if (
          e.holes !== undefined &&
          (!Array.isArray(e.holes) ||
            e.holes.length > 24 ||
            e.holes.some(
              (poly) =>
                !Array.isArray(poly) ||
                poly.length < 3 ||
                poly.length > 256 ||
                poly.some((p) => !point(p)),
            ))
        )
          throw Error("Invalid image cutout.");
        if (
          e.warp !== undefined &&
          (!Array.isArray(e.warp) ||
            e.warp.length !== 4 ||
            e.warp.some((p) => !point(p)))
        )
          throw Error("Invalid image warp.");
        const kinds = new Set([
          "brightness",
          "contrast",
          "saturation",
          "hue",
          "blur",
          "grayscale",
          "sepia",
        ]);
        if (
          e.adjustments !== undefined &&
          (!Array.isArray(e.adjustments) ||
            e.adjustments.length > 16 ||
            e.adjustments.some(
              (a) =>
                !a ||
                typeof a.id !== "string" ||
                a.id.length > 64 ||
                !kinds.has(a.kind) ||
                !finite(a.value) ||
                Math.abs(a.value) > 360 ||
                typeof a.enabled !== "boolean",
            ))
        )
          throw Error("Invalid image adjustment.");
      }
      imageBytes += o.image.data.length;
      if (imageBytes > 12 * 1024 * 1024) throw Error("Image budget exceeded.");
    }
    if (
      o.shape === "mesh" &&
      !o.ink &&
      (!o.geometry || typeof o.geometry !== "object")
    )
      throw Error("Missing mesh geometry.");
    if (o.geometry) {
      vertices += validateMesh(o.geometry);
      if (vertices > MAX_VERTICES) throw Error("Project mesh budget exceeded.");
    }
    for (const l of o.layers) {
      if (
        !l ||
        typeof l.id !== "string" ||
        ids.has(l.id) ||
        typeof l.name !== "string" ||
        typeof l.visible !== "boolean" ||
        typeof l.locked !== "boolean" ||
        !finite(l.opacity) ||
        l.opacity < 0 ||
        l.opacity > 1 ||
        !Array.isArray(l.dabs)
      )
        throw Error("Invalid layer.");
      ids.add(l.id);
      dabs += l.dabs.length;
      if (l.dabs.length && ++paintedLayers > 24)
        throw Error("Project paint layer budget exceeded.");
      if (dabs > 250000) throw Error("Painting exceeds project limit.");
      for (const d of l.dabs)
        if (
          !d ||
          !finite(d.u) ||
          !finite(d.v) ||
          d.u < 0 ||
          d.u > 1 ||
          d.v < 0 ||
          d.v > 1 ||
          !finite(d.size) ||
          d.size <= 0 ||
          d.size > 0.5 ||
          !color(d.color) ||
          !finite(d.opacity) ||
          d.opacity < 0 ||
          d.opacity > 1 ||
          typeof d.erase !== "boolean" ||
          (d.strokeId !== undefined &&
            (typeof d.strokeId !== "string" || d.strokeId.length > 64))
        )
          throw Error("Invalid brush mark.");
    }
  }
  return p;
}
