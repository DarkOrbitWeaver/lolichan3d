import { renderEditedImage, applyImageStructureMask } from "./image-edit";
import * as T from "three";
import type { Dab, Model, Shape } from "../core/document";
export const RES = 1024;
function surface(res = RES) {
  const c = document.createElement("canvas");
  c.width = c.height = res;
  return c;
}
export function stamp(ctx: CanvasRenderingContext2D, d: Dab, shape: Shape) {
  const RES = ctx.canvas.width;
  const x = d.u * RES,
    y = (1 - d.v) * RES,
    r = d.size * RES;
  ctx.save();
  ctx.globalCompositeOperation = d.erase ? "destination-out" : "source-over";
  ctx.globalAlpha = d.opacity;
  ctx.fillStyle = d.color;
  const atlas =
    shape === "cube"
      ? [3, 2]
      : shape === "cylinder"
        ? [3, 1]
        : shape === "cone"
          ? [2, 1]
          : null;
  if (atlas) {
    const w = RES / atlas[0],
      h = RES / atlas[1];
    ctx.beginPath();
    ctx.rect(
      Math.min(atlas[0] - 1, Math.floor(x / w)) * w,
      Math.min(atlas[1] - 1, Math.floor(y / h)) * h,
      w,
      h,
    );
    ctx.clip();
  }
  const wrap = shape === "sphere" || shape === "bowl" || shape === "torus";
  for (const offset of wrap ? [-RES, 0, RES] : [0]) {
    ctx.beginPath();
    ctx.arc(x + offset, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
interface LayerCache {
  canvas: HTMLCanvasElement;
  committed: readonly Dab[];
  preview: Dab[];
}
export class PaintSurface {
  readonly canvas: HTMLCanvasElement;
  readonly texture: T.CanvasTexture;
  private layers = new Map<string, LayerCache>();
  private dirty = true;
  private source: string | undefined;
  private image: HTMLImageElement | null = null;
  private imageReady: Promise<void> = Promise.resolve();
  private disposed = false;
  constructor(
    readonly resolution = RES,
    private changed: () => void = () => {},
  ) {
    this.canvas = surface(resolution);
    this.texture = new T.CanvasTexture(this.canvas);
    this.texture.colorSpace = T.SRGBColorSpace;
    this.texture.minFilter = T.LinearFilter;
    this.texture.generateMipmaps = false;
  }
  private make(): LayerCache {
    return { canvas: surface(this.resolution), committed: [], preview: [] };
  }
  rebuild(o: Model) {
    this.layers.clear();
    this.sync(o);
  }
  ready() {
    return this.imageReady;
  }
  sync(o: Model) {
    if (this.source !== o.image?.data) {
      this.source = o.image?.data;
      this.image = null;
      const source = this.source;
      this.imageReady = source
        ? new Promise<void>((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
              if (!this.disposed && this.source === source) {
                this.image = img;
                this.dirty = true;
                this.changed();
              }
              resolve();
            };
            img.onerror = () => reject(Error("Image cannot be decoded."));
            img.src = source;
          })
        : Promise.resolve();
      void this.imageReady.catch(() => {});
    }

    const keep = new Set(o.layers.map((l) => l.id));
    for (const key of this.layers.keys())
      if (!keep.has(key)) this.layers.delete(key);
    for (const l of o.layers) {
      if (!l.dabs.length) {
        this.layers.delete(l.id);
        continue;
      }
      let cache = this.layers.get(l.id);
      if (cache && cache.committed === l.dabs && !cache.preview.length)
        continue;
      if (
        cache &&
        l.dabs.length === cache.committed.length + cache.preview.length &&
        cache.committed.every((d, i) => l.dabs[i] === d) &&
        cache.preview.every((d, i) => l.dabs[cache!.committed.length + i] === d)
      ) {
        cache.committed = l.dabs;
        cache.preview = [];
        continue;
      }
      cache = this.make();
      const ctx = cache.canvas.getContext("2d")!;
      for (const d of l.dabs) stamp(ctx, d, o.shape);
      cache.committed = l.dabs;
      this.layers.set(l.id, cache);
    }
    this.dirty = true;
    this.compose(o);
  }
  dab(o: Model, lid: string, d: Dab) {
    let c = this.layers.get(lid);
    if (!c) {
      c = this.make();
      this.layers.set(lid, c);
    }
    stamp(c.canvas.getContext("2d")!, d, o.shape);
    c.preview.push(d);
    this.dirty = true;
  }
  previewMask(o: Model, marks: import("../core/document").ImageMaskMark[]) {
    this.dirty = true;
    this.compose(o, marks);
  }
  compose(
    o: Model,
    previewMask: import("../core/document").ImageMaskMark[] = [],
  ) {
    if (!this.dirty) return;
    this.dirty = false;
    const ctx = this.canvas.getContext("2d")!;
    ctx.globalAlpha = 1;
    const RES = this.resolution;
    ctx.clearRect(0, 0, RES, RES);
    if (o.shape !== "sketch" && !o.image) {
      ctx.fillStyle = o.color;
      ctx.fillRect(0, 0, RES, RES);
    }
    if (this.image)
      renderEditedImage(ctx, this.image, o.image?.edit, RES, previewMask);
    for (const l of o.layers) {
      const c = this.layers.get(l.id);
      if (l.visible && c) {
        ctx.globalAlpha = l.opacity;
        ctx.globalCompositeOperation = (
          l.blend && l.blend !== "normal" ? l.blend : "source-over"
        ) as GlobalCompositeOperation;
        ctx.drawImage(c.canvas, 0, 0);
      }
    }
    if (o.image) applyImageStructureMask(ctx, o.image.edit, RES);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    this.texture.needsUpdate = true;
  }
  dispose() {
    this.disposed = true;
    this.texture.dispose();
    this.layers.clear();
  }
}
