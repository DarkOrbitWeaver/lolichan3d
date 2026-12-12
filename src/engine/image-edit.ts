import * as T from "three";
import type {
  ImageAdjustment,
  ImageEdit,
  ImageMaskMark,
  ImagePoint,
} from "../core/document";

const canvas = (n: number) => {
  const c = document.createElement("canvas");
  c.width = c.height = n;
  return c;
};
export const DEFAULT_WARP: [
  [number, number],
  [number, number],
  [number, number],
  [number, number],
] = [
  [0, 1],
  [1, 1],
  [1, 0],
  [0, 0],
];

export function filterString(items: ImageAdjustment[] | undefined) {
  if (!items?.length) return "none";
  return (
    items
      .filter((a) => a.enabled)
      .map((a) => {
        switch (a.kind) {
          case "brightness":
            return `brightness(${Math.max(0, 100 + a.value)}%)`;
          case "contrast":
            return `contrast(${Math.max(0, 100 + a.value)}%)`;
          case "saturation":
            return `saturate(${Math.max(0, 100 + a.value)}%)`;
          case "hue":
            return `hue-rotate(${a.value}deg)`;
          case "blur":
            return `blur(${Math.max(0, a.value)}px)`;
          case "grayscale":
            return `grayscale(${Math.max(0, Math.min(100, a.value))}%)`;
          case "sepia":
            return `sepia(${Math.max(0, Math.min(100, a.value))}%)`;
        }
      })
      .join(" ") || "none"
  );
}
function polygon(
  ctx: CanvasRenderingContext2D,
  points: ImagePoint[],
  n: number,
) {
  ctx.beginPath();
  points.forEach(([u, v], i) =>
    i ? ctx.lineTo(u * n, (1 - v) * n) : ctx.moveTo(u * n, (1 - v) * n),
  );
  ctx.closePath();
}
export function renderEditedImage(
  target: CanvasRenderingContext2D,
  img: HTMLImageElement,
  edit: ImageEdit | undefined,
  n: number,
  preview: ImageMaskMark[] = [],
) {
  const source = canvas(n),
    s = source.getContext("2d")!,
    crop = edit?.crop ?? [0, 0, 1, 1],
    angle = ((edit?.straighten ?? 0) * Math.PI) / 180;
  s.clearRect(0, 0, n, n);
  s.save();
  s.translate(n / 2, n / 2);
  s.rotate(angle);
  s.filter = filterString(edit?.adjustments);
  s.globalAlpha = edit?.opacity ?? 1;
  s.drawImage(
    img,
    crop[0] * img.naturalWidth,
    crop[1] * img.naturalHeight,
    crop[2] * img.naturalWidth,
    crop[3] * img.naturalHeight,
    -n / 2,
    -n / 2,
    n,
    n,
  );
  s.restore();
  const marks = [...(edit?.mask ?? []), ...preview];
  if (marks.length) {
    const manual = canvas(n),
      m = manual.getContext("2d")!;
    m.fillStyle = "#fff";
    m.fillRect(0, 0, n, n);
    for (const d of marks) {
      m.save();
      m.globalAlpha = d.opacity;
      m.globalCompositeOperation = d.reveal ? "source-over" : "destination-out";
      m.fillStyle = "#fff";
      m.beginPath();
      m.arc(d.u * n, (1 - d.v) * n, d.size * n, 0, Math.PI * 2);
      m.fill();
      m.restore();
    }
    s.globalCompositeOperation = "destination-in";
    s.drawImage(manual, 0, 0);
    s.globalCompositeOperation = "source-over";
  }
  target.drawImage(source, 0, 0);
}
export function applyImageStructureMask(
  target: CanvasRenderingContext2D,
  edit: ImageEdit | undefined,
  n: number,
) {
  if (!edit?.clip && !edit?.holes?.length) return;
  const structure = canvas(n),
    m = structure.getContext("2d")!;
  m.fillStyle = "#fff";
  if (edit.clip) {
    polygon(m, edit.clip, n);
    m.fill();
  } else m.fillRect(0, 0, n, n);
  m.globalCompositeOperation = "destination-out";
  for (const hole of edit.holes ?? []) {
    polygon(m, hole, n);
    m.fill();
  }
  target.save();
  target.globalAlpha = 1;
  target.globalCompositeOperation = "destination-in";
  target.drawImage(structure, 0, 0);
  target.restore();
}
export function warpGeometry(edit: ImageEdit | undefined) {
  const w = edit?.warp ?? DEFAULT_WARP;
  // Stored order: top-left, top-right, bottom-right, bottom-left.
  const positions = [w[3], w[2], w[0], w[1]].flatMap(([u, v]) => [
    u * 2 - 1,
    v * 2 - 1,
    0,
  ]);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute(
    "uv",
    new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2),
  );
  g.setIndex([0, 1, 2, 2, 1, 3]);
  g.computeVertexNormals();
  return g;
}
export function warpPoint(edit: ImageEdit | undefined, index: number) {
  return (edit?.warp ?? DEFAULT_WARP)[index];
}
export function normalizeWarpPoint(local: T.Vector3): ImagePoint {
  return [
    T.MathUtils.clamp((local.x + 1) / 2, -0.75, 1.75),
    T.MathUtils.clamp((local.y + 1) / 2, -0.75, 1.75),
  ];
}
export function localWarpPosition(
  edit: ImageEdit | undefined,
  u: number,
  v: number,
) {
  const w = edit?.warp ?? DEFAULT_WARP,
    tl = w[0],
    tr = w[1],
    br = w[2],
    bl = w[3];
  const top: [number, number] = [
      tl[0] + (tr[0] - tl[0]) * u,
      tl[1] + (tr[1] - tl[1]) * u,
    ],
    bottom: [number, number] = [
      bl[0] + (br[0] - bl[0]) * u,
      bl[1] + (br[1] - bl[1]) * u,
    ];
  const p: [number, number] = [
    bottom[0] + (top[0] - bottom[0]) * v,
    bottom[1] + (top[1] - bottom[1]) * v,
  ];
  return new T.Vector3(p[0] * 2 - 1, p[1] * 2 - 1, 0.006);
}
export function adjustmentRange(
  kind: ImageAdjustment["kind"],
): [number, number, number] {
  switch (kind) {
    case "brightness":
    case "contrast":
    case "saturation":
      return [-100, 100, 1];
    case "hue":
      return [-180, 180, 1];
    case "blur":
      return [0, 12, 0.25];
    case "grayscale":
    case "sepia":
      return [0, 100, 1];
  }
}
export function adjustmentDefault(kind: ImageAdjustment["kind"]) {
  switch (kind) {
    case "blur":
      return 2;
    case "grayscale":
    case "sepia":
      return 100;
    case "hue":
      return 15;
    default:
      return 10;
  }
}
