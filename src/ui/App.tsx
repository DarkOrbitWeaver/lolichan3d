import { useEffect, useRef, useState } from "preact/hooks";
import {
  fresh,
  freshSketch,
  layer,
  model,
  validate,
  id,
  type Project,
  type Model,
  type Layer,
  type Shape,
  type Dab,
} from "../core/document";
import { History } from "../core/history";
import {
  restoreWorkspace,
  saveWorkspace,
  listWorkspaces,
  saveThumbnail,
  readWorkspace,
  type WorkspaceInfo,
  type Workspace,
} from "../core/library";
import { download } from "../core/storage";
import {
  Viewport,
  type Brush,
  type Mode,
  type InputState,
  type Guide,
  type TransformTool,
} from "../engine/viewport";
import { importModel, exportGLB } from "../engine/interchange";
import { Icon, type IconName } from "./Icon";
import { IconButton, Action, Range, Toggle } from "./Controls";
import { ProjectLibrary } from "./ProjectLibrary";
import { ColorPicker } from "./ColorPicker";
import type { DrawingTool } from "../engine/stroke-path";

type Panel =
  | "brush"
  | "layers"
  | "objects"
  | "add"
  | "transform"
  | "view"
  | "inside"
  | "access"
  | "canvas";
const modeItems: { mode: Mode; icon: IconName; label: string }[] = [
  { mode: "sketch", icon: "sketch", label: "Sketch" },
  { mode: "draw", icon: "paint", label: "Paint" },
  { mode: "view", icon: "orbit", label: "View" },
  { mode: "shape", icon: "box", label: "Shape" },
  { mode: "inside", icon: "inside", label: "Inside" },
];
const shapes: { shape: Shape; icon: IconName; name: string }[] = [
  { shape: "sphere", icon: "sphere", name: "Sphere" },
  { shape: "cube", icon: "box", name: "Cube" },
  { shape: "cylinder", icon: "cylinder", name: "Cylinder" },
  { shape: "cone", icon: "cone", name: "Cone" },
  { shape: "torus", icon: "torus", name: "Ring" },
  { shape: "bowl", icon: "bowl", name: "Hollow bowl" },
  { shape: "plane", icon: "plane", name: "Solid plane" },
];
const tools: { tool: DrawingTool; icon: IconName; label: string }[] = [
  { tool: "brush", icon: "brush", label: "Brush" },
  { tool: "erase", icon: "erase", label: "Eraser" },
  { tool: "line", icon: "line", label: "Straight line" },
  { tool: "rectangle", icon: "rectangle", label: "Rectangle" },
  { tool: "ellipse", icon: "ellipse", label: "Ellipse" },
];
const titles: Record<Panel, string> = {
  brush: "Brush settings",
  layers: "Layers",
  objects: "Scene objects",
  add: "Add to scene",
  transform: "Transform",
  view: "View controls",
  inside: "Interior",
  access: "Workspace preferences",
  canvas: "Drawing canvas",
};
const safeName = (name: string) =>
  name
    .replace(/[^a-zA-Z0-9._ -]/g, "_")
    .trim()
    .slice(0, 90) || "artwork";
interface Preferences {
  assist: boolean;
  left: boolean;
  paper: boolean;
  grid: boolean;
  eco: boolean;
}
function preferences(): Preferences {
  try {
    return {
      ...{
        assist: false,
        left: true,
        paper: true,
        grid: false,
        eco:
          ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ??
            4) <= 2,
      },
      ...JSON.parse(localStorage.getItem("loli-preferences") || "{}"),
    };
  } catch {
    return {
      assist: false,
      left: true,
      paper: true,
      grid: false,
      eco:
        ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ??
          4) <= 2,
    };
  }
}
declare global {
  interface Window {
    LolichanBack?: () => boolean;
  }
}
export function App() {
  const [history] = useState(() => new History(freshSketch()));
  const [project, setProject] = useState(history.current);
  const workspace = useRef<string>(id());
  const [selected, setSelected] = useState(project.objects[0].id);
  const [activeLayer, setLayer] = useState(project.objects[0].layers[0].id);
  const [mode, setMode] = useState<Mode>("sketch");
  const [transformTool, setTransformTool] = useState<TransformTool>("select");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [gallery, setGallery] = useState(false),
    [items, setItems] = useState<WorkspaceInfo[]>([]);
  const [focus, setFocus] = useState(false),
    [prefs, setPrefs] = useState(preferences);
  const [brush, setBrush] = useState<Brush>({
    color: "#20232c",
    size: 5,
    opacity: 1,
    smoothing: 0.25,
    tool: "brush",
  });
  const [pan, setPan] = useState(false),
    [cut, setCut] = useState(false),
    [cutX, setCutX] = useState(0);
  const [guide, setGuide] = useState<Guide | null>(null);
  const [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [saved, setSaved] = useState(false);
  const [toast, setToast] = useState(""),
    [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    revision = useRef(0);
  const canvas = useRef<HTMLCanvasElement>(null),
    view = useRef<Viewport | null>(null);
  const modelFile = useRef<HTMLInputElement>(null),
    backupFile = useRef<HTMLInputElement>(null);
  const object = project.objects.find((o) => o.id === selected),
    currentLayer = object?.layers.find((l) => l.id === activeLayer);
  const input = useRef<InputState>({
    mode,
    selected,
    layer: activeLayer,
    brush,
    pan,
    clip: null,
    assist: prefs.assist,
    paper: prefs.paper,
    grid: prefs.grid,
    eco: prefs.eco,
    transformTool,
  });
  input.current = {
    mode,
    selected,
    layer: activeLayer,
    brush,
    pan,
    clip: mode === "inside" && cut ? (object?.position[0] ?? 0) + cutX : null,
    assist: prefs.assist,
    paper: prefs.paper,
    grid: prefs.grid,
    eco: prefs.eco,
    transformTool,
  };
  function notify(message: string) {
    setToast(message);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 3200);
  }
  function pref(change: Partial<Preferences>) {
    setPrefs((p) => {
      const next = { ...p, ...change };
      try {
        localStorage.setItem("loli-preferences", JSON.stringify(next));
      } catch {}
      return next;
    });
  }
  function persist(p: Project) {
    const rev = ++revision.current;
    setSaved(false);
    return saveWorkspace({ id: workspace.current, project: p })
      .then(() => {
        if (rev === revision.current) setSaved(true);
      })
      .catch((e) => {
        if (rev === revision.current) {
          setSaved(false);
          notify("Local save failed. Export an editable backup.");
        }
        throw e;
      });
  }
  function saveLater(p: Project) {
    void persist(p).catch(() => {});
  }
  function choose(o: Model) {
    view.current?.cancelGuide();
    setSelected(o.id);
    setLayer(o.layers[0]?.id ?? "");
    if (input.current.mode === "sketch" && o.shape !== "sketch")
      setMode("draw");
    else if (
      (input.current.mode === "draw" || input.current.mode === "inside") &&
      o.shape === "sketch"
    )
      setMode("sketch");
  }
  function display(p: Project) {
    setProject(p);
    view.current?.sync(p);
    const o =
      p.objects.find((o) => o.id === input.current.selected) ?? p.objects[0];
    if (o) {
      setSelected(o.id);
      if (!o.layers.some((l) => l.id === input.current.layer))
        setLayer(o.layers[0]?.id ?? "");
    } else {
      setSelected("");
      setLayer("");
    }
  }
  function commit(p: Project) {
    try {
      validate(p);
      history.commit(p);
      display(p);
      saveLater(p);
      return true;
    } catch (e) {
      notify(String(e));
      return false;
    }
  }
  function updateObject(oid: string, fn: (o: Model) => Model) {
    const p = history.current;
    return commit({
      ...p,
      objects: p.objects.map((o) => (o.id === oid ? fn(o) : o)),
    });
  }
  function updateLayer(lid: string, fn: (l: Layer) => Layer) {
    if (object)
      return updateObject(object.id, (o) => ({
        ...o,
        layers: o.layers.map((l) => (l.id === lid ? fn(l) : l)),
      }));
    return false;
  }
  function stroke(oid: string, lid: string, dabs: Dab[]) {
    const o = history.current.objects.find((o) => o.id === oid),
      l = o?.layers.find((l) => l.id === lid);
    if (!o || !l || l.locked || !l.visible) return false;
    return updateObject(oid, (o) => ({
      ...o,
      layers: o.layers.map((l) =>
        l.id === lid ? { ...l, dabs: [...l.dabs, ...dabs] } : l,
      ),
    }));
  }
  function resetView(p: Project) {
    const o = p.objects[0];
    if (o) {
      choose(o);
      setMode(o.shape === "sketch" ? "sketch" : "draw");
      view.current?.home(o.shape === "sketch");
      if (o.shape === "sketch" && o.position.some((x) => x !== 0))
        view.current?.faceCanvas(o.id);
    } else {
      setSelected("");
      setLayer("");
      setMode("sketch");
      view.current?.home(true);
    }
    setCut(false);
    setPanel(null);
    setFocus(false);
  }
  function applyWorkspace(w: Workspace) {
    workspace.current = w.id;
    history.reset(w.project);
    display(w.project);
    resetView(w.project);
  }
  useEffect(() => {
    if (!canvas.current) return;
    try {
      const v = new Viewport(
        canvas.current,
        () => input.current,
        stroke,
        (oid) => {
          const o = history.current.objects.find((o) => o.id === oid);
          if (o) choose(o);
        },
        notify,
        setGuide,
        (oid, values) => updateObject(oid, (o) => ({ ...o, ...values })),
      );
      view.current = v;
      v.sync(history.current);
      return () => {
        v.dispose();
        view.current = null;
      };
    } catch (e) {
      setError("3D graphics unavailable. " + String(e));
    }
  }, []);
  useEffect(() => {
    let mounted = true;
    restoreWorkspace()
      .then((w) => {
        if (!mounted) return;
        if (w) {
          applyWorkspace(w);
          setSaved(true);
        } else {
          const p = freshSketch(
            (canvas.current?.clientWidth ?? 1) /
              Math.max(1, canvas.current?.clientHeight ?? 1),
          );
          history.reset(p);
          display(p);
          resetView(p);
          saveLater(p);
        }
      })
      .catch(() => {
        if (mounted)
          notify(
            "Could not recover local projects. Export backups before closing.",
          );
      })
      .finally(() => {
        if (mounted) setReady(true);
      });
    return () => {
      mounted = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  useEffect(() => {
    view.current?.invalidate();
  }, [mode, cut, cutX, prefs, selected, project]);
  useEffect(() => {
    view.current?.sync(history.current);
  }, [prefs.eco]);
  useEffect(() => {
    view.current?.cancelGuide();
  }, [mode, selected, activeLayer, brush.tool, panel, focus]);
  useEffect(() => {
    const back = () => {
      if (busy) return true;
      if (gallery) return false;
      if (focus) {
        setFocus(false);
        return true;
      }
      if (panel) {
        setPanel(null);
        return true;
      }
      void openGallery();
      return true;
    };
    window.LolichanBack = back;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (gallery) setGallery(false);
        else back();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      delete window.LolichanBack;
    };
  }, [gallery, focus, panel, busy]);
  async function openGallery() {
    view.current?.cancelInteraction();
    setPanel(null);
    setGallery(true);
    try {
      const thumb = view.current?.thumbnail();
      if (thumb) await saveThumbnail(workspace.current, thumb);
      setItems(await listWorkspaces());
    } catch (e) {
      notify("Project library unavailable. " + String(e));
    }
  }
  async function switchWorkspace(w: Workspace) {
    setBusy(true);
    try {
      await persist(history.current);
      await saveWorkspace(w);
      applyWorkspace(w);
      setSaved(true);
      setGallery(false);
    } catch (e) {
      notify("Could not switch projects. Export a backup first.");
    } finally {
      setBusy(false);
    }
  }
  async function create(kind: "sketch" | "object") {
    const p =
      kind === "sketch"
        ? freshSketch(
            (canvas.current?.clientWidth ?? 1) /
              Math.max(1, canvas.current?.clientHeight ?? 1),
          )
        : fresh();
    if (kind === "object") p.name = "Untitled model";
    await switchWorkspace({ id: id(), project: p });
  }
  async function openExisting(key: string) {
    if (key === workspace.current) {
      setGallery(false);
      return;
    }
    try {
      const w = await readWorkspace(key);
      await switchWorkspace(w);
    } catch (e) {
      notify(String(e));
    }
  }
  function undo() {
    if (!history.canUndo) return;
    view.current?.cancelInteraction();
    const p = history.undo();
    display(p);
    saveLater(p);
  }
  function redo() {
    if (!history.canRedo) return;
    view.current?.cancelInteraction();
    const p = history.redo();
    display(p);
    saveLater(p);
  }
  function togglePanel(p: Panel) {
    setPanel((old) => (old === p ? null : p));
  }
  function tool(t: DrawingTool) {
    setBrush((b) => ({ ...b, tool: t }));
  }
  function addCanvas(depth = 0.75) {
    const p = history.current;
    if (p.objects.length >= 32) {
      notify("Scene object limit reached.");
      return;
    }
    const o = view.current?.createCanvas(depth);
    if (!o) return;
    o.name =
      "Canvas " + (p.objects.filter((x) => x.shape === "sketch").length + 1);
    if (commit({ ...p, objects: [...p.objects, o] })) {
      choose(o);
      setMode("sketch");
      setPanel(null);
      setCut(false);
      notify("New canvas placed in 3D space.");
    }
  }
  function changeMode(m: Mode) {
    view.current?.cancelInteraction();
    setPanel(null);
    setMode(m);
    if (m === "shape") setTransformTool("select");
    if (m === "sketch") {
      const o =
        history.current.objects.find(
          (o) => o.id === selected && o.shape === "sketch",
        ) ??
        history.current.objects.find((o) => o.shape === "sketch" && o.visible);
      if (o) {
        choose(o);
        setMode(m);
      } else addCanvas(0);
    }
    if (m === "draw" || m === "inside") {
      const o =
        history.current.objects.find(
          (o) => o.id === selected && o.shape !== "sketch",
        ) ??
        history.current.objects.find((o) => o.shape !== "sketch" && o.visible);
      if (o) {
        choose(o);
        setMode(m);
      } else {
        setMode("shape");
        setPanel("add");
        notify("Add a model to paint its surface.");
      }
    }
    if (m === "shape" && !object) setPanel("add");
  }
  function add(shape: Shape) {
    const p = history.current;
    if (p.objects.length >= 32) {
      notify("Scene object limit reached.");
      return;
    }
    const o = model(shape);
    const solids = p.objects.filter((x) => x.shape !== "sketch");
    if (solids.length)
      o.position = [Math.max(...solids.map((x) => x.position[0])) + 2.5, 0, 0];
    if (commit({ ...p, objects: [...p.objects, o] })) {
      choose(o);
      setMode("shape");
      setPanel(null);
      view.current?.focus(o.id);
    }
  }
  function addLayer() {
    if (!object || object.layers.length >= 8) {
      notify("Layer limit reached.");
      return;
    }
    const l = layer("Layer " + (object.layers.length + 1));
    if (updateObject(object.id, (o) => ({ ...o, layers: [...o.layers, l] })))
      setLayer(l.id);
  }
  function moveLayer(lid: string, dir: number) {
    if (!object) return;
    const ls = [...object.layers],
      i = ls.findIndex((l) => l.id === lid),
      j = i + dir;
    if (i < 0 || j < 0 || j >= ls.length) return;
    [ls[i], ls[j]] = [ls[j], ls[i]];
    updateObject(object.id, (o) => ({ ...o, layers: ls }));
  }
  function transform(
    key: "position" | "rotation" | "scale",
    axis: number,
    value: number,
  ) {
    if (!object || !Number.isFinite(value)) return;
    const values = [...object[key]] as Model[typeof key];
    values[axis] =
      key === "scale"
        ? Math.max(0.05, Math.min(50, value))
        : Math.max(-100, Math.min(100, value));
    updateObject(object.id, (o) => ({ ...o, [key]: values }));
  }
  function duplicate() {
    if (!object) return;
    const o: Model = {
      ...object,
      id: id(),
      name: object.name + " copy",
      position: [
        object.position[0] + 0.35,
        object.position[1],
        object.position[2],
      ],
      layers: object.layers.map((l) => ({ ...l, id: id() })),
    };
    if (
      commit({ ...history.current, objects: [...history.current.objects, o] })
    )
      choose(o);
  }
  function deleteObject() {
    if (!object) return;
    commit({
      ...history.current,
      objects: history.current.objects.filter((o) => o.id !== object.id),
    });
    notify("Object removed · Undo restores it.");
  }
  async function importFile(file: File) {
    setBusy(true);
    try {
      const imported = await importModel(file);
      const p = history.current;
      if (commit({ ...p, objects: [...p.objects, ...imported] })) {
        choose(imported[0]);
        setMode("shape");
        setGallery(false);
        setPanel("objects");
        view.current?.focus(imported[0].id);
        notify("Model imported.");
      }
    } catch (e) {
      notify(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function importBackup(file: File) {
    setBusy(true);
    try {
      if (file.size > 40 * 1024 * 1024) throw Error("Backup exceeds 40 MB.");
      const p = validate(JSON.parse(await file.text()));
      await persist(history.current);
      const w = { id: id(), project: p };
      await saveWorkspace(w);
      applyWorkspace(w);
      setSaved(true);
      setGallery(false);
      notify("Backup opened as a new project.");
    } catch (e) {
      notify(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function output(kind: "backup" | "model" | "image") {
    if (busy) return;
    setBusy(true);
    try {
      const p = history.current,
        n = safeName(p.name);
      let blob: Blob, ext: string;
      if (kind === "backup") {
        blob = new Blob([JSON.stringify(p)], { type: "application/json" });
        ext = "loli3d";
      } else if (kind === "model") {
        if (!view.current) throw Error("3D graphics unavailable.");
        blob = await exportGLB(view.current.group);
        ext = "glb";
      } else {
        if (!view.current) throw Error("3D graphics unavailable.");
        blob = await view.current.capture();
        ext = "png";
      }
      await download(blob, n + "." + ext);
      notify(
        kind === "backup"
          ? "Editable backup exported."
          : kind === "image"
            ? "Image saved."
            : "3D model exported.",
      );
    } catch (e) {
      notify(String(e));
    } finally {
      setBusy(false);
    }
  }
  const icon = (
    name: IconName,
    label: string,
    onClick: () => void,
    active = false,
    disabled = false,
  ) => (
    <IconButton
      icon={name}
      label={label}
      onClick={onClick}
      active={active}
      disabled={disabled}
    />
  );
  const drawing = mode === "sketch" || mode === "draw" || mode === "inside";
  const modeLabel = modeItems.find((m) => m.mode === mode)?.label ?? "Sketch";
  const hint =
    mode === "view"
      ? pan
        ? "Drag to move the view"
        : "Drag to orbit · pinch to zoom"
      : mode === "shape"
        ? transformTool === "select"
          ? "Select or add an object"
          : "Drag to " + transformTool + " the selection"
        : drawing &&
            (brush.tool === "line" ||
              brush.tool === "rectangle" ||
              brush.tool === "ellipse")
          ? "Tap two points or drag"
          : mode === "sketch"
            ? "Draw freely on your canvas"
            : "Draw on the selected surface";
  return (
    <main
      class={
        "studio " +
        (prefs.assist ? "assisted " : "") +
        (prefs.left ? "left-rail " : "right-rail ") +
        (focus ? "focus-mode " : "") +
        (prefs.paper ? "paper" : "slate")
      }
    >
      <div
        class="editor-surface"
        inert={gallery}
        aria-hidden={gallery ? "true" : undefined}
      >
        <div class="artwork">
          <canvas ref={canvas} aria-label="Interactive 3D artwork viewport" />
          {guide && (
            <svg class="draw-guide" aria-hidden="true">
              {guide.tool === "rectangle" ? (
                <rect
                  x={Math.min(guide.start[0], guide.end[0])}
                  y={Math.min(guide.start[1], guide.end[1])}
                  width={Math.abs(guide.end[0] - guide.start[0])}
                  height={Math.abs(guide.end[1] - guide.start[1])}
                />
              ) : guide.tool === "ellipse" ? (
                <ellipse
                  cx={(guide.start[0] + guide.end[0]) / 2}
                  cy={(guide.start[1] + guide.end[1]) / 2}
                  rx={Math.abs(guide.end[0] - guide.start[0]) / 2}
                  ry={Math.abs(guide.end[1] - guide.start[1]) / 2}
                />
              ) : (
                <line
                  x1={guide.start[0]}
                  y1={guide.start[1]}
                  x2={guide.end[0]}
                  y2={guide.end[1]}
                />
              )}
              <circle cx={guide.start[0]} cy={guide.start[1]} r="5" />
            </svg>
          )}
          {error && (
            <div class="graphics-error" role="alert">
              {error}
            </div>
          )}
        </div>
        {!focus && (
          <header class="editor-header">
            <IconButton
              icon="gallery"
              label="Project library"
              onClick={() => void openGallery()}
            />
            <button class="project-title" onClick={() => void openGallery()}>
              <strong>{project.name || "Untitled"}</strong>
              <span
                aria-label={saved ? "Saved on this device" : "Saving"}
                title={saved ? "Saved on this device" : "Saving"}
              >
                {saved ? (
                  <Icon name="check" size={12} />
                ) : (
                  <span class="save-dot" />
                )}
              </span>
            </button>
            <div class="header-actions">
              {icon("undo", "Undo", undo, false, !history.canUndo)}
              {icon("redo", "Redo", redo, false, !history.canRedo)}
              {icon("focus", "Focus mode", () => {
                setFocus(true);
                setPanel(null);
              })}
            </div>
          </header>
        )}
        {focus ? (
          <div class="focus-top glass">
            {icon("undo", "Undo", undo, false, !history.canUndo)}
            {icon("redo", "Redo", redo, false, !history.canRedo)}
            {icon("exitFocus", "Exit focus mode", () => setFocus(false))}
          </div>
        ) : (
          <>
            <div class="scene-tag">
              <span class="mode-dot" />
              <span>{modeLabel}</span>
              {object && (
                <>
                  <span class="tag-divider" />
                  <span class="tag-object">{object.name}</span>
                </>
              )}
            </div>
            <div class="tool-rail glass" aria-label="Contextual tools">
              {drawing && (
                <>
                  {tools.map((t) => (
                    <IconButton
                      key={t.tool}
                      icon={t.icon}
                      label={t.label}
                      onClick={() => tool(t.tool)}
                      active={brush.tool === t.tool}
                    />
                  ))}
                  <div class="rail-divider" />
                  <button
                    class="ink-button"
                    aria-label="Brush settings"
                    title="Brush color and settings"
                    onClick={() => togglePanel("brush")}
                  >
                    <span style={{ background: brush.color }} />
                    <small>{brush.size}</small>
                  </button>
                  {mode === "sketch" &&
                    icon(
                      "plus",
                      "New spatial canvas",
                      () => togglePanel("canvas"),
                      panel === "canvas",
                    )}
                  {mode === "inside" &&
                    icon(
                      "inside",
                      "Cutaway settings",
                      () => togglePanel("inside"),
                      panel === "inside",
                    )}
                </>
              )}
              {mode === "view" && (
                <>
                  {icon("orbit", "Orbit", () => setPan(false), !pan)}
                  {icon("pan", "Pan", () => setPan(true), pan)}
                  {icon(
                    "target",
                    "Focus object",
                    () => view.current?.focus(selected),
                    false,
                    !object,
                  )}
                  {icon("home", "Reset view", () =>
                    view.current?.home(object?.shape === "sketch"),
                  )}
                  {icon(
                    "settings",
                    "View controls",
                    () => togglePanel("view"),
                    panel === "view",
                  )}
                </>
              )}
              {mode === "shape" && (
                <>
                  {icon(
                    "target",
                    "Select object",
                    () => setTransformTool("select"),
                    transformTool === "select",
                  )}
                  {icon(
                    "move",
                    "Move object",
                    () => {
                      setTransformTool("move");
                      setPanel(null);
                    },
                    transformTool === "move",
                    !object,
                  )}
                  {icon(
                    "rotate",
                    "Rotate object",
                    () => {
                      setTransformTool("rotate");
                      setPanel(null);
                    },
                    transformTool === "rotate",
                    !object,
                  )}
                  {icon(
                    "scale",
                    "Scale object",
                    () => {
                      setTransformTool("scale");
                      setPanel(null);
                    },
                    transformTool === "scale",
                    !object,
                  )}
                  {icon(
                    "plus",
                    "Add object",
                    () => togglePanel("add"),
                    panel === "add",
                  )}
                  {icon(
                    "move",
                    "Transform",
                    () => togglePanel("transform"),
                    panel === "transform",
                    !object,
                  )}
                  {icon("copy", "Duplicate object", duplicate, false, !object)}
                  {icon("trash", "Delete object", deleteObject, false, !object)}
                </>
              )}
            </div>
            <div class="view-rail glass">
              {icon("plus", "Zoom in", () => view.current?.zoom(0.84))}
              {icon("minus", "Zoom out", () => view.current?.zoom(1.19))}
              {icon(
                "target",
                "Center selection",
                () => view.current?.focus(selected),
                false,
                !object,
              )}
              {object?.shape === "sketch" &&
                icon("plane", "Face canvas", () =>
                  view.current?.faceCanvas(selected),
                )}
              <div class="rail-divider" />
              {icon(
                "layers",
                "Layers",
                () => togglePanel("layers"),
                panel === "layers",
              )}
              {icon(
                "objects",
                "Objects",
                () => togglePanel("objects"),
                panel === "objects",
              )}
            </div>
            <div class="context-hint">{hint}</div>
            <nav class="mode-dock glass" aria-label="Editing modes">
              {modeItems.map((m) => (
                <button
                  key={m.mode}
                  class={"mode-button " + (mode === m.mode ? "active" : "")}
                  aria-label={m.label}
                  aria-pressed={mode === m.mode}
                  onClick={() => changeMode(m.mode)}
                >
                  <Icon name={m.icon} size={22} />
                  <span>{m.label}</span>
                </button>
              ))}
              <div class="dock-divider" />
              {icon(
                "settings",
                "Workspace preferences",
                () => togglePanel("access"),
                panel === "access",
              )}
            </nav>
          </>
        )}
        {panel && !focus && !gallery && (
          <aside class="inspector" aria-label={titles[panel]}>
            <div class="sheet-handle" />
            <div class="inspector-header">
              <div>
                <div class="section-kicker">EDIT</div>
                <h2>{titles[panel]}</h2>
              </div>
              <IconButton
                icon="close"
                label="Close panel"
                onClick={() => setPanel(null)}
              />
            </div>
            <div class="inspector-body">
              {panel === "brush" && (
                <>
                  <ColorPicker
                    value={brush.color}
                    change={(color) => setBrush((b) => ({ ...b, color }))}
                  />
                  <Range
                    title="Brush size"
                    min={1}
                    max={64}
                    step={1}
                    value={brush.size}
                    change={(v) => setBrush((b) => ({ ...b, size: v }))}
                  />
                  <Range
                    title="Opacity"
                    min={0.05}
                    max={1}
                    step={0.05}
                    value={brush.opacity}
                    change={(v) => setBrush((b) => ({ ...b, opacity: v }))}
                  />
                  <Range
                    title="Stabilization"
                    min={0}
                    max={1}
                    step={0.1}
                    value={brush.smoothing}
                    change={(v) => setBrush((b) => ({ ...b, smoothing: v }))}
                  />
                  <p class="muted">
                    Use straight line or shape tools for precise two-point
                    drawing.
                  </p>
                </>
              )}
              {panel === "canvas" && (
                <>
                  <p class="muted">
                    Draw on a transparent sheet suspended in space. Rotate the
                    scene to see its depth, or create another canvas at a
                    different distance.
                  </p>
                  <div class="action-grid">
                    <Action icon="plus" onClick={() => addCanvas(0.75)} primary>
                      Add canvas behind
                    </Action>
                    <Action icon="plus" onClick={() => addCanvas(-0.75)}>
                      Add canvas in front
                    </Action>
                    <Action
                      icon="plane"
                      onClick={() => {
                        view.current?.faceCanvas(selected);
                        setPanel(null);
                      }}
                      disabled={object?.shape !== "sketch"}
                    >
                      Face current canvas
                    </Action>
                    <Action
                      icon="move"
                      onClick={() => setPanel("transform")}
                      disabled={!object}
                    >
                      Move / rotate canvas
                    </Action>
                  </div>
                </>
              )}
              {panel === "view" && (
                <>
                  <div class="action-grid">
                    <Action
                      icon="arrowLeft"
                      onClick={() => view.current?.rotate(-0.15, 0)}
                    >
                      Rotate left
                    </Action>
                    <Action
                      icon="arrowRight"
                      onClick={() => view.current?.rotate(0.15, 0)}
                    >
                      Rotate right
                    </Action>
                    <Action
                      icon="up"
                      onClick={() => view.current?.rotate(0, -0.15)}
                    >
                      Tilt up
                    </Action>
                    <Action
                      icon="down"
                      onClick={() => view.current?.rotate(0, 0.15)}
                    >
                      Tilt down
                    </Action>
                    <Action
                      icon="target"
                      onClick={() => view.current?.focus(selected)}
                    >
                      Center selection
                    </Action>
                    <Action
                      icon="home"
                      onClick={() =>
                        view.current?.home(object?.shape === "sketch")
                      }
                    >
                      Reset view
                    </Action>
                  </div>
                  <Toggle
                    label="Ground grid"
                    checked={prefs.grid}
                    change={(v) => pref({ grid: v })}
                  />
                </>
              )}
              {panel === "inside" && (
                <>
                  <Toggle
                    label="Temporary cutaway"
                    checked={cut}
                    change={setCut}
                    detail="Hide one side without cutting geometry."
                  />
                  <Range
                    title="Cut position"
                    min={-3}
                    max={3}
                    step={0.1}
                    value={cutX}
                    change={setCutX}
                  />
                  <p class="muted">
                    Choose a hollow bowl or an imported hollow model to paint
                    real interior surfaces. A section view does not create a
                    cavity.
                  </p>
                </>
              )}
              {panel === "add" && (
                <>
                  <div class="shape-grid">
                    {shapes.map((s) => (
                      <button
                        key={s.shape}
                        class="shape-tile"
                        onClick={() => add(s.shape)}
                      >
                        <Icon name={s.icon} size={29} />
                        <span>{s.name}</span>
                      </button>
                    ))}
                    <button class="shape-tile" onClick={() => addCanvas(0)}>
                      <Icon name="sketch" size={29} />
                      <span>Drawing canvas</span>
                    </button>
                  </div>
                  <Action
                    icon="import"
                    onClick={() => modelFile.current?.click()}
                    disabled={busy}
                  >
                    Import GLB / OBJ
                  </Action>
                </>
              )}
              {panel === "transform" && object && (
                <>
                  <div class="selected-heading">
                    <Icon name={object.shape === "sketch" ? "sketch" : "box"} />
                    {object.name}
                  </div>
                  {(["position", "rotation", "scale"] as const).map((key) => (
                    <div class="transform-group" key={key}>
                      <h3>
                        {key === "rotation"
                          ? "Rotation (degrees)"
                          : key === "position"
                            ? "Position"
                            : "Scale"}
                      </h3>
                      <div class="axis-grid">
                        {(["X", "Y", "Z"] as const).map((a, i) => {
                          const units = key === "rotation" ? 180 / Math.PI : 1,
                            step = key === "rotation" ? 5 : 0.1,
                            value = object[key][i] * units;
                          return (
                            <div key={a} class="axis-field">
                              <label>
                                {a}
                                <input
                                  type="number"
                                  aria-label={key + " " + a}
                                  step={step}
                                  value={Number(value.toFixed(2))}
                                  onChange={(e) =>
                                    transform(
                                      key,
                                      i,
                                      e.currentTarget.valueAsNumber / units,
                                    )
                                  }
                                />
                              </label>
                              <div>
                                {icon(
                                  "minus",
                                  "Decrease " + key + " " + a,
                                  () =>
                                    transform(key, i, (value - step) / units),
                                )}
                                {icon("plus", "Increase " + key + " " + a, () =>
                                  transform(key, i, (value + step) / units),
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </>
              )}
              {panel === "objects" && (
                <>
                  <div class="action-grid">
                    <Action icon="plus" onClick={() => setPanel("add")}>
                      Add object
                    </Action>
                    <Action
                      icon="import"
                      onClick={() => modelFile.current?.click()}
                    >
                      Import model
                    </Action>
                  </div>
                  <div class="item-list">
                    {project.objects.map((o) => (
                      <div
                        key={o.id}
                        class={
                          "object-row " + (o.id === selected ? "selected" : "")
                        }
                      >
                        <button class="row-main" onClick={() => choose(o)}>
                          <span
                            class="row-thumbnail"
                            style={{
                              background:
                                o.shape === "sketch" ? "#ece8df" : o.color,
                            }}
                          >
                            <Icon
                              name={o.shape === "sketch" ? "sketch" : "box"}
                            />
                          </span>
                          <span>
                            {o.name}
                            <small>
                              {o.shape === "sketch"
                                ? "Spatial canvas"
                                : o.shape}
                            </small>
                          </span>
                        </button>
                        {icon(
                          o.visible ? "eye" : "eyeOff",
                          o.visible ? "Hide " + o.name : "Show " + o.name,
                          () =>
                            updateObject(o.id, (m) => ({
                              ...m,
                              visible: !m.visible,
                            })),
                        )}
                      </div>
                    ))}
                  </div>
                  {object && (
                    <>
                      <label class="name-field">
                        Object name
                        <input
                          value={object.name}
                          onChange={(e) =>
                            updateObject(object.id, (o) => ({
                              ...o,
                              name: e.currentTarget.value,
                            }))
                          }
                        />
                      </label>
                      {object.shape !== "sketch" && (
                        <ColorPicker
                          label="Object base color"
                          value={object.color}
                          change={(color) =>
                            updateObject(object.id, (o) => ({ ...o, color }))
                          }
                        />
                      )}
                      <div class="action-grid">
                        <Action
                          icon="target"
                          onClick={() => {
                            view.current?.focus(selected);
                            setPanel(null);
                          }}
                        >
                          Focus
                        </Action>
                        <Action
                          icon="move"
                          onClick={() => setPanel("transform")}
                        >
                          Transform
                        </Action>
                        <Action icon="copy" onClick={duplicate}>
                          Duplicate
                        </Action>
                        <Action icon="trash" onClick={deleteObject}>
                          Delete object
                        </Action>
                      </div>
                    </>
                  )}
                </>
              )}
              {panel === "layers" && (
                <>
                  <Action
                    icon="plus"
                    onClick={addLayer}
                    disabled={!object}
                    primary
                  >
                    Add paint layer
                  </Action>
                  <div class="item-list">
                    {object?.layers
                      .slice()
                      .reverse()
                      .map((l) => (
                        <div
                          key={l.id}
                          class={
                            "object-row " +
                            (l.id === activeLayer ? "selected" : "")
                          }
                        >
                          <button
                            class="row-main"
                            onClick={() => setLayer(l.id)}
                          >
                            <span class="layer-thumbnail">
                              <Icon name="layers" />
                            </span>
                            <span>
                              {l.name}
                              <small>
                                {Math.round(l.opacity * 100)}% opacity
                              </small>
                            </span>
                          </button>
                          {icon(
                            l.visible ? "eye" : "eyeOff",
                            l.visible ? "Hide " + l.name : "Show " + l.name,
                            () =>
                              updateLayer(l.id, (x) => ({
                                ...x,
                                visible: !x.visible,
                              })),
                          )}
                          {icon(
                            l.locked ? "lock" : "unlock",
                            l.locked ? "Unlock " + l.name : "Lock " + l.name,
                            () =>
                              updateLayer(l.id, (x) => ({
                                ...x,
                                locked: !x.locked,
                              })),
                          )}
                        </div>
                      ))}
                  </div>
                  {currentLayer && (
                    <>
                      <label class="name-field">
                        Layer name
                        <input
                          value={currentLayer.name}
                          onChange={(e) =>
                            updateLayer(currentLayer.id, (l) => ({
                              ...l,
                              name: e.currentTarget.value,
                            }))
                          }
                        />
                      </label>
                      <Range
                        title="Layer opacity"
                        min={0}
                        max={1}
                        step={0.05}
                        value={currentLayer.opacity}
                        change={(v) =>
                          updateLayer(currentLayer.id, (l) => ({
                            ...l,
                            opacity: v,
                          }))
                        }
                      />
                      <div class="action-grid">
                        <Action
                          icon="up"
                          onClick={() => moveLayer(currentLayer.id, 1)}
                        >
                          Move up
                        </Action>
                        <Action
                          icon="down"
                          onClick={() => moveLayer(currentLayer.id, -1)}
                        >
                          Move down
                        </Action>
                        <Action
                          icon="erase"
                          onClick={() =>
                            updateLayer(currentLayer.id, (l) => ({
                              ...l,
                              dabs: [],
                            }))
                          }
                          disabled={currentLayer.locked}
                        >
                          Clear marks
                        </Action>
                        <Action
                          icon="trash"
                          onClick={() => {
                            if (object)
                              updateObject(object.id, (o) => ({
                                ...o,
                                layers: o.layers.filter(
                                  (l) => l.id !== currentLayer.id,
                                ),
                              }));
                          }}
                          disabled={
                            currentLayer.locked ||
                            (object?.layers.length ?? 0) <= 1
                          }
                        >
                          Delete layer
                        </Action>
                      </div>
                    </>
                  )}
                  {!object && (
                    <p class="muted">
                      Select a canvas or model to edit its layers.
                    </p>
                  )}
                </>
              )}
              {panel === "access" && (
                <>
                  <Toggle
                    label="Assisted touch"
                    detail="Larger controls, slower camera and stronger stroke smoothing."
                    checked={prefs.assist}
                    change={(v) => {
                      pref({ assist: v });
                      if (v) setBrush((b) => ({ ...b, smoothing: 0.65 }));
                    }}
                  />
                  <Toggle
                    label="Tools on left"
                    detail="Switch off for right-handed tool placement."
                    checked={prefs.left}
                    change={(v) => pref({ left: v })}
                  />
                  <Toggle
                    label="Light drawing paper"
                    detail="Switch between paper and dark studio."
                    checked={prefs.paper}
                    change={(v) => pref({ paper: v })}
                  />
                  <Toggle
                    label="Ground grid"
                    checked={prefs.grid}
                    change={(v) => pref({ grid: v })}
                  />
                  <Toggle
                    label="Economy rendering"
                    detail="Lower preview and sketch cache resolution; your editable artwork is unchanged."
                    checked={prefs.eco}
                    change={(v) => pref({ eco: v })}
                  />
                  <Action
                    icon="focus"
                    onClick={() => {
                      setFocus(true);
                      setPanel(null);
                    }}
                  >
                    Enter focus mode
                  </Action>
                  <p class="muted">
                    One finger draws or navigates according to the active mode.
                    Two fingers pan and pinch. Lines and shapes also support
                    tapping two points.
                  </p>
                </>
              )}
            </div>
          </aside>
        )}
      </div>
      {gallery && (
        <ProjectLibrary
          items={items}
          active={workspace.current}
          name={project.name}
          saved={saved}
          close={() => {
            setGallery(false);
            setToast("");
          }}
          create={(kind) => void create(kind)}
          open={(key) => void openExisting(key)}
          rename={(name) => commit({ ...history.current, name })}
          backup={() => void output("backup")}
          restore={() => backupFile.current?.click()}
          exportModel={() => void output("model")}
          exportImage={() => void output("image")}
          importModel={() => modelFile.current?.click()}
          busy={busy}
        />
      )}
      {toast && (
        <div class="toast" role="status">
          <Icon name="help" size={17} />
          {toast}
          <IconButton
            icon="close"
            label="Dismiss message"
            onClick={() => setToast("")}
          />
        </div>
      )}
      <span class="sr-only" role="status">
        {saved ? "Saved locally" : busy ? "Working" : "Saving"}
      </span>
      {(!ready || busy) && (
        <div class="busy-overlay" role="status">
          <div class="spinner" />
          <span>{ready ? "Working…" : "Opening your studio…"}</span>
        </div>
      )}
      <input
        ref={modelFile}
        hidden
        type="file"
        accept=".glb,.obj"
        onChange={(e) => {
          const f = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (f) void importFile(f);
        }}
      />
      <input
        ref={backupFile}
        hidden
        type="file"
        accept=".loli3d"
        onChange={(e) => {
          const f = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (f) void importBackup(f);
        }}
      />
    </main>
  );
}
