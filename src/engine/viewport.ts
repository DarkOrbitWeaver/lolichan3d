import * as T from "three";
import { geometry } from "./geometry";
import { PaintSurface } from "./paint";
import {
  model,
  type Dab,
  type Model,
  type Project,
  type Vec3,
} from "../core/document";
import { shapePath, type DrawingTool, type Point } from "./stroke-path";

export type Mode = "sketch" | "draw" | "view" | "shape" | "inside";
export interface Brush {
  color: string;
  size: number;
  opacity: number;
  smoothing: number;
  tool: DrawingTool;
}
export type TransformTool = "select" | "move" | "rotate" | "scale";
export type TransformValues = Pick<Model, "position" | "rotation" | "scale">;
export interface InputState {
  transformTool: TransformTool;
  mode: Mode;
  selected: string;
  layer: string;
  brush: Brush;
  pan: boolean;
  clip: number | null;
  assist: boolean;
  precision: boolean;
  paper: boolean;
  grid: boolean;
  eco: boolean;
}
type SurfaceMaterial = T.MeshStandardMaterial | T.MeshBasicMaterial;
interface Entry {
  mesh: T.Mesh<T.BufferGeometry, SurfaceMaterial>;
  paint: PaintSurface;
  model: Model;
}
export type Orientation = [Point, Point, Point];
export interface Guide {
  tool: DrawingTool;
  start: Point;
  end: Point;
}
export class Viewport {
  readonly scene = new T.Scene();
  readonly group = new T.Group();
  readonly camera = new T.PerspectiveCamera(38, 1, 0.05, 160);
  private renderer: T.WebGLRenderer;
  private resize: ResizeObserver;
  private grid: T.GridHelper;
  private canvasOutline = new T.LineLoop(
    new T.BufferGeometry().setFromPoints([
      new T.Vector3(-1, -1, 0),
      new T.Vector3(1, -1, 0),
      new T.Vector3(1, 1, 0),
      new T.Vector3(-1, 1, 0),
    ]),
    new T.LineBasicMaterial({
      color: 0x7897c5,
      transparent: true,
      opacity: 0.75,
      depthTest: false,
    }),
  );
  private entries = new Map<string, Entry>();
  private ray = new T.Raycaster();
  private target = new T.Vector3();
  private orbit = new T.Spherical(4.7, Math.PI / 2, 0);
  private raf = 0;
  private pointer: number | null = null;
  private contacts = new Map<number, Point>();
  private gesturing = false;
  private last: Point = [0, 0];
  private filtered: Point = [0, 0];
  private start: Point = [0, 0];
  private stroke: Dab[] = [];
  private lastJournal = 0;
  private journaled = false;
  private strokeTarget: { object: string; layer: string } | null = null;
  private anchor: { point: Point; key: string } | null = null;
  private clipPlane = new T.Plane(new T.Vector3(-1, 0, 0), 0);
  private strokeBrush: Brush | null = null;
  private dragging: {
    entry: Entry;
    tool: Exclude<TransformTool, "select">;
    changed: boolean;
  } | null = null;

  constructor(
    private canvas: HTMLCanvasElement,
    private state: () => InputState,
    private onStroke: (o: string, l: string, d: Dab[]) => boolean,
    private onSelect: (o: string) => void,
    private onStatus: (s: string) => void,
    private onGuide: (guide: Guide | null) => void,
    private onDraft: (object: string, layer: string, dabs: Dab[]) => void,
    private onDraftEnd: (committed: boolean) => void,
    private onOrientation: (axes: Orientation) => void,
    private onTransform: (id: string, values: TransformValues) => boolean,
  ) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "low-power",
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.localClippingEnabled = true;
    this.scene.add(this.group, new T.HemisphereLight(0xf1f5ff, 0x69717d, 2.1));
    const key = new T.DirectionalLight(0xffffff, 2.1);
    key.position.set(3, 5, 4);
    this.scene.add(key);
    this.grid = new T.GridHelper(20, 40, 0x95a3b2, 0xb7bdc6);
    this.grid.position.y = -1.05;
    this.scene.add(this.grid, this.canvasOutline);
    this.canvasOutline.visible = false;
    this.resize = new ResizeObserver(() => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.invalidate();
    });
    this.resize.observe(canvas);
    this.updateCamera();
    canvas.addEventListener("pointerdown", this.down);
    canvas.addEventListener("pointermove", this.move);
    canvas.addEventListener("pointerup", this.up);
    canvas.addEventListener("pointercancel", this.cancel);
    canvas.addEventListener("lostpointercapture", this.cancel);
    canvas.addEventListener("wheel", this.wheel, { passive: false });
    canvas.addEventListener("webglcontextlost", this.lost);
    canvas.addEventListener("webglcontextrestored", this.restored);
  }
  private lost = (e: Event) => {
    e.preventDefault();
    this.cancelInteraction();
    this.onStatus("Graphics paused. Restoring your artwork…");
  };
  private restored = () => {
    for (const e of this.entries.values()) e.paint.rebuild(e.model);
    this.invalidate();
  };
  private makeMaterial(o: Model, p: PaintSurface): SurfaceMaterial {
    if (o.shape === "sketch")
      return new T.MeshBasicMaterial({
        map: p.texture,
        transparent: true,
        alphaTest: 0.02,
        depthWrite: false,
        side: T.DoubleSide,
      });
    return new T.MeshStandardMaterial({
      map: p.texture,
      roughness: 0.72,
      side: T.DoubleSide,
    });
  }
  sync(project: Project) {
    const keep = new Set(project.objects.map((o) => o.id));
    for (const [id, e] of this.entries)
      if (!keep.has(id)) {
        this.group.remove(e.mesh);
        e.mesh.geometry.dispose();
        e.mesh.material.dispose();
        e.paint.dispose();
        this.entries.delete(id);
      }
    const sketchSlots = project.objects
      .filter((o) => o.shape === "sketch")
      .reduce((n, o) => n + 1 + o.layers.length, 0);
    for (const o of project.objects) {
      const resolution =
        o.shape === "sketch" && sketchSlots <= 6 && !this.state().eco
          ? 2048
          : 1024;
      let e = this.entries.get(o.id);
      if (!e) {
        const paint = new PaintSurface(resolution);
        const mesh = new T.Mesh(geometry(o), this.makeMaterial(o, paint));
        mesh.userData.id = o.id;
        this.group.add(mesh);
        e = { mesh, paint, model: o };
        this.entries.set(o.id, e);
        paint.rebuild(o);
      } else if (e.paint.resolution !== resolution) {
        e.paint.dispose();
        e.paint = new PaintSurface(resolution);
        e.mesh.material.map = e.paint.texture;
        e.mesh.material.needsUpdate = true;
        e.paint.rebuild(o);
      }
      if (e.model !== o) {
        if (e.model.geometry !== o.geometry || e.model.shape !== o.shape) {
          const next = geometry(o);
          e.mesh.geometry.dispose();
          e.mesh.geometry = next;
        }
        if (e.model.shape !== o.shape) {
          e.mesh.material.dispose();
          e.mesh.material = this.makeMaterial(o, e.paint);
          e.paint.rebuild(o);
        } else if (e.model.layers !== o.layers || e.model.color !== o.color)
          e.paint.sync(o);
        e.model = o;
      }
      e.mesh.position.fromArray(o.position);
      e.mesh.rotation.set(...o.rotation);
      e.mesh.scale.fromArray(o.scale);
      e.mesh.visible = o.visible;
      e.mesh.name = o.name;
    }
    this.group.updateMatrixWorld(true);
    this.invalidate();
  }
  thumbnail(): string {
    this.renderFrame();
    const c = document.createElement("canvas");
    c.width = 192;
    c.height = 144;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = this.state().paper ? "#f4f3ef" : "#222833";
    ctx.fillRect(0, 0, c.width, c.height);
    const scale = Math.min(
      c.width / this.canvas.width,
      c.height / this.canvas.height,
    );
    const w = this.canvas.width * scale,
      h = this.canvas.height * scale;
    ctx.drawImage(this.canvas, (c.width - w) / 2, (c.height - h) / 2, w, h);
    return c.toDataURL("image/jpeg", 0.78);
  }
  private renderFrame() {
    const s = this.state();
    const ratio = Math.min(devicePixelRatio, s.eco ? 1 : 1.75);
    if (this.renderer.getPixelRatio() !== ratio)
      this.renderer.setPixelRatio(ratio);
    this.scene.background = new T.Color(s.paper ? "#f4f3ef" : "#222833");
    this.grid.visible = s.grid;
    const selected = this.entries.get(s.selected);
    this.canvasOutline.visible =
      !!selected &&
      selected.model.shape === "sketch" &&
      selected.mesh.visible &&
      (s.mode === "view" || s.mode === "shape");
    if (this.canvasOutline.visible && selected) {
      this.canvasOutline.position.copy(selected.mesh.position);
      this.canvasOutline.quaternion.copy(selected.mesh.quaternion);
      this.canvasOutline.scale.copy(selected.mesh.scale);
    }
    this.clipPlane.constant = s.clip ?? 0;
    for (const e of this.entries.values()) {
      e.paint.compose(e.model);
      const mat = e.mesh.material,
        planes = s.clip === null ? [] : [this.clipPlane];
      if (mat.clippingPlanes?.length !== planes.length) {
        mat.clippingPlanes = planes;
        mat.needsUpdate = true;
      }
    }
    this.renderer.render(this.scene, this.camera);
  }
  invalidate() {
    if (!this.raf)
      this.raf = requestAnimationFrame(() => {
        this.raf = 0;
        this.renderFrame();
      });
  }
  capture(): Promise<Blob> {
    this.renderFrame();
    return new Promise((resolve, reject) =>
      this.canvas.toBlob(
        (b) => (b ? resolve(b) : reject(Error("Image export failed."))),
        "image/png",
      ),
    );
  }
  private updateCamera() {
    this.camera.position.setFromSpherical(this.orbit).add(this.target);
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
    const inv = this.camera.quaternion.clone().invert();
    this.onOrientation(
      [
        new T.Vector3(1, 0, 0),
        new T.Vector3(0, 1, 0),
        new T.Vector3(0, 0, 1),
      ].map((v) => {
        v.applyQuaternion(inv);
        return [v.x * 19, -v.y * 19] as Point;
      }) as Orientation,
    );
    this.invalidate();
  }
  standardView(axis: "front" | "back" | "left" | "right" | "top" | "bottom") {
    this.cancelGuide();
    const angles = {
      front: [Math.PI / 2, 0],
      back: [Math.PI / 2, Math.PI],
      left: [Math.PI / 2, -Math.PI / 2],
      right: [Math.PI / 2, Math.PI / 2],
      top: [0.001, 0],
      bottom: [Math.PI - 0.001, 0],
    }[axis];
    this.orbit.phi = angles[0];
    this.orbit.theta = angles[1];
    this.updateCamera();
  }
  zoom(f: number) {
    this.cancelGuide();
    this.orbit.radius = T.MathUtils.clamp(this.orbit.radius * f, 0.35, 65);
    this.updateCamera();
  }
  rotate(dx: number, dy: number) {
    this.cancelGuide();
    this.orbit.theta += dx;
    this.orbit.phi = T.MathUtils.clamp(
      this.orbit.phi + dy,
      0.05,
      Math.PI - 0.05,
    );
    this.updateCamera();
  }
  pan(dx: number, dy: number) {
    this.cancelGuide();
    const right = new T.Vector3().setFromMatrixColumn(
        this.camera.matrixWorld,
        0,
      ),
      up = new T.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    const scale =
      (2 *
        this.orbit.radius *
        Math.tan(T.MathUtils.degToRad(this.camera.fov / 2))) /
      Math.max(1, this.canvas.clientHeight);
    this.target
      .addScaledVector(right, -dx * scale)
      .addScaledVector(up, dy * scale);
    this.updateCamera();
  }
  home(sketch = false) {
    this.cancelGuide();
    this.target.set(0, 0, 0);
    this.orbit.set(4.7, sketch ? Math.PI / 2 : 1.15, sketch ? 0 : 0.7);
    this.updateCamera();
  }
  focus(id: string) {
    this.cancelGuide();
    const e = this.entries.get(id);
    if (!e) return;
    const box = new T.Box3().setFromObject(e.mesh);
    if (box.isEmpty()) return;
    box.getCenter(this.target);
    if (e.model.shape === "sketch") {
      this.faceCanvas(id);
      return;
    }
    this.orbit.radius = T.MathUtils.clamp(
      (box.getSize(new T.Vector3()).length() * 1.5) /
        Math.min(1, this.camera.aspect),
      0.5,
      65,
    );
    this.updateCamera();
  }
  faceCanvas(id: string) {
    this.cancelGuide();
    const e = this.entries.get(id);
    if (!e || e.model.shape !== "sketch") return;
    const normal = new T.Vector3(0, 0, 1).applyQuaternion(e.mesh.quaternion);
    this.target.copy(e.mesh.position);
    const distance = Math.max(0.7, Math.min(45, e.model.scale[1] * 1.65));
    this.orbit.setFromVector3(normal.multiplyScalar(distance));
    this.orbit.phi = T.MathUtils.clamp(this.orbit.phi, 0.05, Math.PI - 0.05);
    this.updateCamera();
  }
  createCanvas(depth: number): Model {
    const o = model("sketch");
    const forward = this.camera.getWorldDirection(new T.Vector3());
    const distance = T.MathUtils.clamp(this.orbit.radius + depth, 0.65, 45);
    o.position = this.camera.position
      .clone()
      .addScaledVector(forward, distance)
      .toArray() as Vec3;
    const euler = new T.Euler().setFromQuaternion(this.camera.quaternion);
    o.rotation = [euler.x, euler.y, euler.z];
    const extent = Math.max(
      1,
      Math.min(
        45,
        distance *
          Math.tan(T.MathUtils.degToRad(this.camera.fov / 2)) *
          Math.max(
            1,
            this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight),
          ) *
          1.45,
      ),
    );
    o.scale = [extent, extent, extent];
    o.layers[0].name = "Ink";
    return o;
  }
  private setupRay(x: number, y: number) {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(
      new T.Vector2(
        ((x - r.left) / r.width) * 2 - 1,
        (-(y - r.top) / r.height) * 2 + 1,
      ),
      this.camera,
    );
  }
  private hit(x: number, y: number, canvasId?: string) {
    this.setupRay(x, y);
    const s = this.state();
    if (canvasId) {
      const e = this.entries.get(canvasId);
      return e?.mesh.visible
        ? this.ray.intersectObject(e.mesh, false)[0]
        : undefined;
    }
    return this.ray
      .intersectObjects(this.group.children, false)
      .find(
        (h) =>
          h.object.visible &&
          this.entries.get(h.object.userData.id)?.model.shape !== "sketch" &&
          (s.clip === null || h.point.x <= s.clip + 1e-5),
      );
  }
  private paintAt(x: number, y: number) {
    const t = this.strokeTarget,
      b = this.strokeBrush;
    if (!t || !b || this.stroke.length >= 10000) return;
    const entry = this.entries.get(t.object);
    if (!entry) return;
    const sketch = entry.model.shape === "sketch";
    if (this.state().precision && (b.tool === "brush" || b.tool === "erase")) {
      const bounds = this.canvas.getBoundingClientRect();
      y = Math.max(bounds.top + 2, y - 32);
      this.canvas.parentElement?.style.setProperty(
        "--cursor-x",
        x - bounds.left + "px",
      );
      this.canvas.parentElement?.style.setProperty(
        "--cursor-y",
        y - bounds.top + "px",
      );
      this.canvas.parentElement?.classList.add("precision-drawing");
    }
    const hit = this.hit(x, y, sketch ? t.object : undefined);
    if (!hit || hit.object.userData.id !== t.object || !hit.uv) return;
    // Sketch brush diameter is expressed in screen pixels and converted to UV
    // radius at the hit depth; this keeps the finger brush usable after zooming.
    const span =
      2 * hit.distance * Math.tan(T.MathUtils.degToRad(this.camera.fov / 2));
    const radius = sketch
      ? (b.size * span) /
        (4 * Math.max(1, this.canvas.clientHeight) * entry.model.scale[1])
      : b.size / 1024;
    const d: Dab = {
      u: T.MathUtils.clamp(hit.uv.x, 0, 1),
      v: T.MathUtils.clamp(hit.uv.y, 0, 1),
      size: T.MathUtils.clamp(radius, 0.0004, 0.25),
      color: b.color,
      opacity: b.opacity,
      erase: b.tool === "erase",
    };
    this.stroke.push(d);
    entry.paint.dab(entry.model, t.layer, d);
    this.invalidate();
  }
  flushDraft(force = false) {
    const t = this.strokeTarget,
      b = this.strokeBrush;
    if (
      !t ||
      !b ||
      !this.stroke.length ||
      (b.tool !== "brush" && b.tool !== "erase")
    )
      return;
    const now = performance.now();
    if (!force && now - this.lastJournal < 450 && this.journaled) return;
    this.lastJournal = now;
    this.journaled = true;
    this.onDraft(t.object, t.layer, this.stroke.slice());
  }
  private segment(a: Point, b: Point) {
    const spacing = Math.max(1, (this.strokeBrush?.size ?? 5) * 0.24);
    const count = Math.min(
      100,
      Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / spacing)),
    );
    for (let i = 1; i <= count; i++)
      this.paintAt(
        a[0] + ((b[0] - a[0]) * i) / count,
        a[1] + ((b[1] - a[1]) * i) / count,
      );
  }
  private guide(tool: DrawingTool, a: Point, b: Point) {
    const r = this.canvas.getBoundingClientRect();
    this.onGuide({
      tool,
      start: [a[0] - r.left, a[1] - r.top],
      end: [b[0] - r.left, b[1] - r.top],
    });
  }
  cancelGuide() {
    this.anchor = null;
    this.onGuide(null);
  }
  cancelInteraction() {
    this.finish(false);
    this.contacts.clear();
    this.gesturing = false;
    this.cancelGuide();
  }
  private down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const p: Point = [e.clientX, e.clientY];
    this.contacts.set(e.pointerId, p);
    this.canvas.setPointerCapture(e.pointerId);
    if (this.contacts.size > 1) {
      this.finish(false);
      this.cancelGuide();
      this.gesturing = true;
      return;
    }
    if (this.gesturing) return;
    this.pointer = e.pointerId;
    this.start = this.last = this.filtered = p;
    const s = this.state();
    if (s.mode === "view") return;
    if (s.mode === "shape") {
      if (s.transformTool === "select") {
        const h = this.hit(...p);
        if (h) this.onSelect(h.object.userData.id);
      } else {
        const entry = this.entries.get(s.selected);
        if (entry?.model.visible)
          this.dragging = { entry, tool: s.transformTool, changed: false };
        else this.onStatus("Select a visible object first.");
      }
      return;
    }
    const entry = this.entries.get(s.selected),
      l = entry?.model.layers.find((l) => l.id === s.layer);
    if (!entry || !entry.model.visible || !l || l.locked || !l.visible) {
      this.onStatus("Choose a visible, unlocked drawing layer.");
      return;
    }
    if (!entry.mesh.geometry.attributes.uv) {
      this.onStatus("This model has no paintable UV map.");
      return;
    }
    this.strokeTarget = { object: s.selected, layer: s.layer };
    this.strokeBrush = { ...s.brush };
    this.stroke = [];
    this.journaled = false;
    this.lastJournal = 0;
    if (s.brush.tool === "brush" || s.brush.tool === "erase") {
      this.cancelGuide();
      this.paintAt(...p);
      this.flushDraft();
    } else {
      const key = s.selected + ":" + s.layer + ":" + s.brush.tool;
      if (this.anchor?.key !== key) this.cancelGuide();
      this.guide(s.brush.tool, this.anchor?.point ?? p, p);
    }
  };
  private move = (e: PointerEvent) => {
    const previous = this.contacts.get(e.pointerId);
    if (!previous) return;
    const p: Point = [e.clientX, e.clientY];
    if (this.gesturing) {
      const other = [...this.contacts.entries()].find(
        ([k]) => k !== e.pointerId,
      )?.[1];
      this.contacts.set(e.pointerId, p);
      if (other) {
        const a = Math.hypot(previous[0] - other[0], previous[1] - other[1]),
          b = Math.hypot(p[0] - other[0], p[1] - other[1]);
        if (a > 6 && b > 6) this.zoom(a / b);
        this.pan((p[0] - previous[0]) / 2, (p[1] - previous[1]) / 2);
      }
      return;
    }
    this.contacts.set(e.pointerId, p);
    if (e.pointerId !== this.pointer) return;
    const s = this.state(),
      dx = p[0] - this.last[0],
      dy = p[1] - this.last[1];
    this.last = p;
    if (s.mode === "view") {
      if (s.pan) this.pan(dx, dy);
      else
        this.rotate(
          -dx * (s.assist ? 0.003 : 0.007),
          -dy * (s.assist ? 0.003 : 0.007),
        );
      return;
    }
    if (this.dragging) {
      const { entry, tool } = this.dragging,
        mesh = entry.mesh,
        o = entry.model;
      const dx = p[0] - this.start[0],
        dy = p[1] - this.start[1];
      if (Math.hypot(dx, dy) < 2 && !this.dragging.changed) return;
      this.dragging.changed = true;
      const sensitivity = s.assist ? 0.5 : 1;
      if (tool === "move") {
        const distance = this.camera.position.distanceTo(mesh.position);
        const unit =
          ((2 *
            distance *
            Math.tan(T.MathUtils.degToRad(this.camera.fov / 2))) /
            Math.max(1, this.canvas.clientHeight)) *
          sensitivity;
        const right = new T.Vector3().setFromMatrixColumn(
            this.camera.matrixWorld,
            0,
          ),
          up = new T.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
        mesh.position
          .fromArray(o.position)
          .addScaledVector(right, dx * unit)
          .addScaledVector(up, -dy * unit);
        mesh.position.clampScalar(-100, 100);
      } else if (tool === "rotate")
        mesh.rotation.set(
          o.rotation[0] + dy * 0.008 * sensitivity,
          o.rotation[1] + dx * 0.008 * sensitivity,
          o.rotation[2],
        );
      else {
        const factor = Math.exp((dx - dy) * 0.007 * sensitivity);
        mesh.scale
          .fromArray(o.scale)
          .multiplyScalar(factor)
          .clampScalar(0.05, 50);
      }
      mesh.updateMatrixWorld(true);
      this.invalidate();
      return;
    }
    if (!this.strokeTarget || !this.strokeBrush) return;
    const b = this.strokeBrush;
    if (b.tool !== "brush" && b.tool !== "erase") {
      this.guide(b.tool, this.anchor?.point ?? this.start, p);
      return;
    }
    const f = 1 - b.smoothing * 0.85,
      next: Point = [
        this.filtered[0] + (p[0] - this.filtered[0]) * f,
        this.filtered[1] + (p[1] - this.filtered[1]) * f,
      ];
    this.segment(this.filtered, next);
    this.filtered = next;
    this.flushDraft();
  };
  private finish(commit: boolean) {
    this.canvas.parentElement?.classList.remove("precision-drawing");
    const drag = this.dragging;
    this.dragging = null;
    if (drag) {
      const { entry, changed } = drag,
        mesh = entry.mesh,
        o = entry.model;
      const values: TransformValues = {
        position: mesh.position.toArray() as Vec3,
        rotation: [mesh.rotation.x, mesh.rotation.y, mesh.rotation.z],
        scale: mesh.scale.toArray() as Vec3,
      };
      if (!commit || !changed || !this.onTransform(o.id, values)) {
        mesh.position.fromArray(o.position);
        mesh.rotation.set(...o.rotation);
        mesh.scale.fromArray(o.scale);
        mesh.updateMatrixWorld(true);
      }
      this.invalidate();
    }
    const t = this.strokeTarget,
      d = this.stroke;
    this.pointer = null;
    this.strokeTarget = null;
    this.strokeBrush = null;
    this.stroke = [];
    const accepted = !!(
      t &&
      d.length &&
      commit &&
      this.onStroke(t.object, t.layer, d)
    );
    if (this.journaled) {
      this.journaled = false;
      this.onDraftEnd(accepted);
    }
    if (t && d.length && !accepted) {
      const e = this.entries.get(t.object);
      if (e) e.paint.rebuild(e.model);
      this.invalidate();
    }
  }
  private up = (e: PointerEvent) => {
    this.contacts.delete(e.pointerId);
    if (this.gesturing) {
      if (!this.contacts.size) this.gesturing = false;
      return;
    }
    if (e.pointerId !== this.pointer) return;
    const t = this.strokeTarget,
      b = this.strokeBrush,
      p: Point = [e.clientX, e.clientY];
    if (t && b) {
      if (b.tool === "brush" || b.tool === "erase") {
        if (Math.hypot(p[0] - this.filtered[0], p[1] - this.filtered[1]) > 1)
          this.segment(this.filtered, p);
      } else {
        const key = t.object + ":" + t.layer + ":" + b.tool,
          anchor = this.anchor?.key === key ? this.anchor.point : null;
        if (
          !anchor &&
          Math.hypot(p[0] - this.start[0], p[1] - this.start[1]) < 8
        ) {
          this.anchor = { point: p, key };
          this.guide(b.tool, p, p);
          this.finish(false);
          this.onStatus("Tap the end point.");
          return;
        }
        for (const point of shapePath(
          b.tool,
          anchor ?? this.start,
          p,
          Math.max(1, b.size * 0.24),
        ))
          this.paintAt(...point);
        this.cancelGuide();
      }
    }
    this.finish(true);
  };
  private cancel = (e: PointerEvent) => {
    this.contacts.delete(e.pointerId);
    if (e.pointerId === this.pointer) {
      this.finish(false);
      this.cancelGuide();
    }
    if (!this.contacts.size) this.gesturing = false;
  };
  private wheel = (e: WheelEvent) => {
    e.preventDefault();
    this.zoom(Math.exp(e.deltaY * 0.001));
  };
  dispose() {
    this.resize.disconnect();
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener("pointerdown", this.down);
    this.canvas.removeEventListener("pointermove", this.move);
    this.canvas.removeEventListener("pointerup", this.up);
    this.canvas.removeEventListener("pointercancel", this.cancel);
    this.canvas.removeEventListener("lostpointercapture", this.cancel);
    this.canvas.removeEventListener("wheel", this.wheel);
    this.canvas.removeEventListener("webglcontextlost", this.lost);
    this.canvas.removeEventListener("webglcontextrestored", this.restored);
    this.canvasOutline.geometry.dispose();
    this.canvasOutline.material.dispose();
    this.grid.geometry.dispose();
    (this.grid.material as T.Material).dispose();
    for (const e of this.entries.values()) {
      e.mesh.geometry.dispose();
      e.mesh.material.dispose();
      e.paint.dispose();
    }
    this.renderer.dispose();
  }
}
