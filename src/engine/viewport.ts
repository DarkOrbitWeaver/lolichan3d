import * as T from "three";
import { geometry } from "./geometry";
import { PaintSurface } from "./paint";
import type { Dab, Model, Project } from "../core/document";
export type Mode = "draw" | "view" | "shape" | "inside";
export interface Brush {
  color: string;
  size: number;
  opacity: number;
  erase: boolean;
  smoothing: number;
}
export interface InputState {
  mode: Mode;
  selected: string;
  layer: string;
  brush: Brush;
  pan: boolean;
  clip: number | null;
  assist: boolean;
}
export class Viewport {
  readonly scene = new T.Scene();
  readonly group = new T.Group();
  readonly camera = new T.PerspectiveCamera(38, 1, 0.05, 100);
  private renderer: T.WebGLRenderer;
  private resize: ResizeObserver;
  private entries = new Map<
    string,
    {
      mesh: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
      paint: PaintSurface;
      model: Model;
    }
  >();
  private ray = new T.Raycaster();
  private target = new T.Vector3();
  private orbit = new T.Spherical(4.7, 1.15, 0.7);
  private raf = 0;
  private pointer: number | null = null;
  private last: [number, number] = [0, 0];
  private filtered: [number, number] = [0, 0];
  private stroke: Dab[] = [];
  private strokeTarget: { object: string; layer: string } | null = null;
  private plane = new T.Plane(new T.Vector3(-1, 0, 0), 0);
  constructor(
    private canvas: HTMLCanvasElement,
    private state: () => InputState,
    private onStroke: (o: string, l: string, d: Dab[]) => boolean,
    private onSelect: (o: string) => void,
    private onStatus: (s: string) => void,
  ) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "low-power",
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.localClippingEnabled = true;
    this.scene.background = new T.Color("#262b36");
    this.scene.add(this.group, new T.HemisphereLight(0xe4eeff, 0x646477, 2));
    const key = new T.DirectionalLight(0xffffff, 2.1);
    key.position.set(3, 5, 4);
    this.scene.add(key);
    const grid = new T.GridHelper(12, 24, 0x505b70, 0x3a414f);
    grid.position.y = -1.05;
    this.scene.add(grid);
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
  }
  private lost = (e: Event) => {
    e.preventDefault();
    this.onStatus("Graphics context lost. Save or reload to recover.");
  };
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
    for (const o of project.objects) {
      let e = this.entries.get(o.id);
      if (!e) {
        const paint = new PaintSurface();
        const mesh = new T.Mesh(
          geometry(o),
          new T.MeshStandardMaterial({
            map: paint.texture,
            roughness: 0.72,
            side: T.DoubleSide,
          }),
        );
        mesh.userData.id = o.id;
        this.group.add(mesh);
        e = { mesh, paint, model: o };
        this.entries.set(o.id, e);
        paint.rebuild(o);
      } else if (e.model !== o) {
        if (e.model.geometry !== o.geometry || e.model.shape !== o.shape) {
          e.mesh.geometry.dispose();
          e.mesh.geometry = geometry(o);
        }
        if (e.model.layers !== o.layers || e.model.color !== o.color)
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
  invalidate() {
    if (!this.raf)
      this.raf = requestAnimationFrame(() => {
        this.raf = 0;
        const clip = this.state().clip;
        this.plane.constant = clip ?? 0;
        for (const e of this.entries.values()) {
          e.paint.compose(e.model);
          const mat = e.mesh.material;
          const planes = clip === null ? [] : [this.plane];
          if (mat.clippingPlanes?.length !== planes.length) {
            mat.clippingPlanes = planes;
            mat.needsUpdate = true;
          }
        }
        this.renderer.render(this.scene, this.camera);
      });
  }
  private updateCamera() {
    this.camera.position.setFromSpherical(this.orbit).add(this.target);
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
    this.invalidate();
  }
  zoom(f: number) {
    this.orbit.radius = T.MathUtils.clamp(this.orbit.radius * f, 0.35, 45);
    this.updateCamera();
  }
  rotate(dx: number, dy: number) {
    this.orbit.theta += dx;
    this.orbit.phi = T.MathUtils.clamp(
      this.orbit.phi + dy,
      0.05,
      Math.PI - 0.05,
    );
    this.updateCamera();
  }
  focus(id: string) {
    const entry = this.entries.get(id);
    if (!entry) return;
    entry.mesh.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(entry.mesh);
    if (box.isEmpty()) return;
    box.getCenter(this.target);
    const size = box.getSize(new T.Vector3()).length();
    this.orbit.radius = T.MathUtils.clamp(size * 1.65, 0.5, 45);
    this.updateCamera();
  }
  home() {
    this.target.set(0, 0, 0);
    this.orbit.set(4.7, 1.15, 0.7);
    this.updateCamera();
  }
  private hit(x: number, y: number) {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(
      new T.Vector2(
        ((x - r.left) / r.width) * 2 - 1,
        (-(y - r.top) / r.height) * 2 + 1,
      ),
      this.camera,
    );
    const clip = this.state().clip;
    return this.ray
      .intersectObjects(this.group.children, false)
      .find(
        (h) => h.object.visible && (clip === null || h.point.x <= clip + 1e-5),
      );
  }
  private paintAt(x: number, y: number) {
    const s = this.state(),
      hit = this.hit(x, y);
    if (
      !hit ||
      !this.strokeTarget ||
      hit.object.userData.id !== this.strokeTarget.object ||
      !hit.uv
    )
      return;
    const e = this.entries.get(this.strokeTarget.object);
    if (!e) return;
    const brush = s.brush;
    const d: Dab = {
      u: T.MathUtils.clamp(hit.uv.x, 0, 1),
      v: T.MathUtils.clamp(hit.uv.y, 0, 1),
      size: brush.size / 1024,
      color: brush.color,
      opacity: brush.opacity,
      erase: brush.erase,
    };
    if (this.stroke.length >= 10000) return;
    this.stroke.push(d);
    e.paint.dab(e.model, this.strokeTarget.layer, d);
    this.invalidate();
  }
  private down = (e: PointerEvent) => {
    if (this.pointer !== null || e.button !== 0) return;
    e.preventDefault();
    this.pointer = e.pointerId;
    this.canvas.setPointerCapture(e.pointerId);
    this.last = this.filtered = [e.clientX, e.clientY];
    const s = this.state();
    if (s.mode === "draw" || s.mode === "inside") {
      const entry = this.entries.get(s.selected),
        l = entry?.model.layers.find((l) => l.id === s.layer);
      if (!entry || !l || l.locked || !l.visible) {
        this.onStatus("Select an unlocked visible paint layer.");
        return;
      }
      if (!entry.mesh.geometry.attributes.uv) {
        this.onStatus("This mesh has no UV coordinates.");
        return;
      }
      this.stroke = [];
      this.strokeTarget = { object: s.selected, layer: s.layer };
      this.paintAt(e.clientX, e.clientY);
    } else if (s.mode === "shape") {
      const h = this.hit(e.clientX, e.clientY);
      if (h) this.onSelect(h.object.userData.id);
    }
  };
  private move = (e: PointerEvent) => {
    if (e.pointerId !== this.pointer) return;
    const s = this.state();
    const dx = e.clientX - this.last[0],
      dy = e.clientY - this.last[1];
    this.last = [e.clientX, e.clientY];
    if (s.mode === "view") {
      if (s.pan) {
        const right = new T.Vector3().setFromMatrixColumn(
            this.camera.matrixWorld,
            0,
          ),
          up = new T.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
        this.target
          .addScaledVector(right, -dx * this.orbit.radius * 0.002)
          .addScaledVector(up, dy * this.orbit.radius * 0.002);
        this.updateCamera();
      } else
        this.rotate(
          -dx * (s.assist ? 0.003 : 0.007),
          -dy * (s.assist ? 0.003 : 0.007),
        );
    } else if (this.strokeTarget) {
      const f = 1 - s.brush.smoothing * 0.85;
      const next: [number, number] = [
        this.filtered[0] + (e.clientX - this.filtered[0]) * f,
        this.filtered[1] + (e.clientY - this.filtered[1]) * f,
      ];
      const distance = Math.hypot(
        next[0] - this.filtered[0],
        next[1] - this.filtered[1],
      );
      const count = Math.min(
        80,
        Math.max(1, Math.ceil(distance / Math.max(2, s.brush.size / 5))),
      );
      for (let i = 1; i <= count; i++)
        this.paintAt(
          this.filtered[0] + ((next[0] - this.filtered[0]) * i) / count,
          this.filtered[1] + ((next[1] - this.filtered[1]) * i) / count,
        );
      this.filtered = next;
    }
  };
  private finish(commit: boolean) {
    const t = this.strokeTarget,
      d = this.stroke;
    this.pointer = null;
    this.strokeTarget = null;
    this.stroke = [];
    if (t && d.length) {
      if (!commit || !this.onStroke(t.object, t.layer, d)) {
        const e = this.entries.get(t.object);
        if (e) e.paint.rebuild(e.model);
        this.invalidate();
      }
    }
  }
  private up = (e: PointerEvent) => {
    if (e.pointerId === this.pointer) this.finish(true);
  };
  private cancel = (e: PointerEvent) => {
    if (e.pointerId === this.pointer) this.finish(false);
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
    for (const e of this.entries.values()) {
      e.mesh.geometry.dispose();
      e.mesh.material.dispose();
      e.paint.dispose();
    }
    this.renderer.dispose();
  }
}
