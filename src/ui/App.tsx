import {
  importIllustration,
  imageRelief,
  translateStroke,
} from "../engine/spatial";
import { LaunchBrand } from "./LaunchBrand";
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
  type ImagePoint,
  type ImageMaskMark,
  type ImageAdjustment,
  type AdjustmentKind,
  type BlendMode,
} from "../core/document";
import { History } from "../core/history";
import {
  restoreWorkspace,
  saveWorkspace,
  listWorkspaces,
  saveThumbnail,
  readWorkspace,
  listVersions,
  readVersion,
  journalStroke,
  clearStrokeDraft,
  recoverStrokeDraft,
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
  type Orientation,
} from "../engine/viewport";
import { importModel, exportGLB } from "../engine/interchange";
import { Icon, type IconName } from "./Icon";
import { IconButton, Action, Range, Toggle } from "./Controls";
import { ProjectLibrary } from "./ProjectLibrary";
import { ColorPicker } from "./ColorPicker";
import type { DrawingTool } from "../engine/stroke-path";
import { adjustmentRange, adjustmentDefault } from "../engine/image-edit";

type Panel =
  | "brush"
  | "layers"
  | "objects"
  | "add"
  | "transform"
  | "view"
  | "inside"
  | "access"
  | "canvas"
  | "shapes"
  | "profile"
  | "spatial"
  | "strokeEdit"
  | "journey"
  | "imageEdit";
const modeItems: { mode: Mode; icon: IconName; label: string }[] = [
  { mode: "sketch", icon: "sketch", label: "Sketch" },
  { mode: "draw", icon: "paint", label: "Paint" },
  { mode: "view", icon: "orbit", label: "View" },
  { mode: "shape", icon: "box", label: "Model" },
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
  shapes: "Drawing tools",
  profile: "Workspace profile",
  spatial: "3D ink",
  strokeEdit: "Stroke selection",
  journey: "Camera journey",
  imageEdit: "Image editing",
};
const safeName = (name: string) =>
  name
    .replace(/[^a-zA-Z0-9._ -]/g, "_")
    .trim()
    .slice(0, 90) || "artwork";
interface Preferences {
  assist: boolean;
  profile?: "standard" | "assisted" | "precision";
  pinNav?: boolean;
  lowerTools?: boolean;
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
  const [spatialTool, setSpatialTool] = useState<
    "normal" | "select" | "ink" | "path"
  >("normal");
  const [inkDepth, setInkDepth] = useState(2);
  const [pathDepth, setPathDepth] = useState(0);
  const [pickedStroke, setPickedStroke] = useState<string | null>(null);
  const [imageTool, setImageTool] = useState<InputState["imageTool"]>("normal");
  const [maskSize, setMaskSize] = useState(28);
  const [imageSelection, setImageSelection] = useState<ImagePoint[] | null>(
    null,
  );
  const [imageSection, setImageSection] = useState<
    "crop" | "mask" | "select" | "warp" | "adjust" | "layers"
  >("crop");
  const [reliefDepth, setReliefDepth] = useState(0.35);
  const [journeySeconds, setJourneySeconds] = useState(3);
  const [playing, setPlaying] = useState(false);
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
  const [orientation, setOrientation] = useState<Orientation>([
    [19, 0],
    [0, -19],
    [0, 0],
  ]);
  const [guide, setGuide] = useState<Guide | null>(null);
  const [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [saved, setSaved] = useState(false);
  const [toast, setToast] = useState(""),
    [error, setError] = useState("");
  const [storageError, setStorageError] = useState(false),
    [recoveryBlocked, setRecoveryBlocked] = useState(false);
  const profile = prefs.profile ?? (prefs.assist ? "assisted" : "standard");
  const previousMode = useRef<Mode>("sketch");
  const [draftActive, setDraftActive] = useState(false),
    [recoveredDraft, setRecoveredDraft] = useState<Project | null>(null);
  const draftPending = useRef<{
      w: Workspace;
      object: string;
      layer: string;
      dabs: Dab[];
    } | null>(null),
    draftWriting = useRef(false);
  const galleryBack = useRef<(() => boolean) | null>(null);
  const eraserSize = useRef(14),
    penSize = useRef(5);
  const activeLayers = useRef(new Map<string, string>());
  const [focusTools, setFocusTools] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    revision = useRef(0);
  const canvas = useRef<HTMLCanvasElement>(null),
    view = useRef<Viewport | null>(null);
  const imageFile = useRef<HTMLInputElement>(null);
  const modelFile = useRef<HTMLInputElement>(null),
    backupFile = useRef<HTMLInputElement>(null);
  const object = project.objects.find((o) => o.id === selected),
    currentLayer = object?.layers.find((l) => l.id === activeLayer),
    imageEdit = object?.image?.edit,
    imageCrop = imageEdit?.crop ?? [0, 0, 1, 1],
    cropMargins = {
      left: imageCrop[0],
      top: imageCrop[1],
      right: 1 - imageCrop[0] - imageCrop[2],
      bottom: 1 - imageCrop[1] - imageCrop[3],
    };
  const input = useRef<InputState>({
    mode,
    selected,
    layer: activeLayer,
    brush,
    pan,
    clip: null,
    assist: profile !== "standard",
    precision: profile === "precision",
    paper: prefs.paper,
    grid: prefs.grid,
    eco: prefs.eco,
    transformTool,
    spatialTool,
    inkDepth,
    pathDepth,
    pickedStroke,
    imageTool,
    maskSize,
    imageSelection,
  });
  input.current = {
    mode,
    selected,
    layer: activeLayer,
    brush: {
      ...brush,
      smoothing:
        profile === "assisted"
          ? Math.max(0.65, brush.smoothing)
          : brush.smoothing,
    },
    pan,
    clip: mode === "inside" && cut ? (object?.position[0] ?? 0) + cutX : null,
    assist: profile !== "standard",
    precision: profile === "precision",
    paper: prefs.paper,
    grid: prefs.grid,
    eco: prefs.eco,
    transformTool,
    spatialTool,
    inkDepth,
    pathDepth,
    pickedStroke,
    imageTool,
    maskSize,
    imageSelection,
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
        if (rev === revision.current) {
          setSaved(true);
          setStorageError(false);
        }
      })
      .catch((e) => {
        if (rev === revision.current) {
          setSaved(false);
          setStorageError(true);
        }
        throw e;
      });
  }
  function journal(object: string, layer: string, dabs: Dab[]) {
    setDraftActive(true);
    draftPending.current = {
      w: { id: workspace.current, project: history.current },
      object,
      layer,
      dabs,
    };
    if (draftWriting.current) return;
    draftWriting.current = true;
    void (async () => {
      try {
        while (draftPending.current) {
          const next = draftPending.current;
          draftPending.current = null;
          await journalStroke(next.w, next.object, next.layer, next.dabs);
        }
      } catch {
        notify(
          "Live stroke recovery unavailable. Completed edits will still be saved.",
        );
      } finally {
        draftWriting.current = false;
      }
    })();
  }
  function endDraft(committed: boolean) {
    draftPending.current = null;
    setDraftActive(false);
    if (!committed) {
      void clearStrokeDraft(workspace.current).catch(() => {
        setStorageError(true);
        setSaved(false);
      });
    }
  }
  function saveLater(p: Project) {
    void persist(p).catch(() => {});
  }
  function choose(o: Model) {
    view.current?.cancelPath();
    setImageTool("normal");
    setImageSelection(null);
    setPickedStroke(null);
    setSpatialTool("normal");
    view.current?.cancelGuide();
    setSelected(o.id);
    const remembered = activeLayers.current.get(o.id);
    setLayer(
      o.layers.some((l) => l.id === remembered)
        ? remembered!
        : (o.layers[0]?.id ?? ""),
    );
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
    try {
      view.current?.sync(p);
    } catch {
      setError(
        "Graphics could not display this artwork. Your document is still available for backup.",
      );
    }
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
      saveLater(p);
      display(p);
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
  function updateImageEdit(
    oid: string,
    fn: (
      edit: NonNullable<Model["image"]>["edit"],
    ) => NonNullable<Model["image"]>["edit"],
  ) {
    return updateObject(oid, (o) =>
      o.image ? { ...o, image: { ...o.image, edit: fn(o.image.edit) } } : o,
    );
  }
  function appendImageMask(oid: string, marks: ImageMaskMark[]) {
    return updateImageEdit(oid, (e) => ({
      ...e,
      mask: [...(e?.mask ?? []), ...marks].slice(-20000),
    }));
  }
  function applyWarp(
    oid: string,
    warp: [ImagePoint, ImagePoint, ImagePoint, ImagePoint],
  ) {
    return updateImageEdit(oid, (e) => ({ ...e, warp }));
  }
  function setCropMargin(
    which: "left" | "top" | "right" | "bottom",
    value: number,
  ) {
    if (!object?.image) return;
    const c = object.image.edit?.crop ?? [0, 0, 1, 1],
      margins = {
        left: c[0],
        top: c[1],
        right: 1 - c[0] - c[2],
        bottom: 1 - c[1] - c[3],
      };
    margins[which] = Math.max(0, Math.min(0.9, value));
    if (margins.left + margins.right > 0.95) {
      if (which === "left") margins.right = 0.95 - margins.left;
      else if (which === "right") margins.left = 0.95 - margins.right;
    }
    if (margins.top + margins.bottom > 0.95) {
      if (which === "top") margins.bottom = 0.95 - margins.top;
      else if (which === "bottom") margins.top = 0.95 - margins.bottom;
    }
    const crop: [number, number, number, number] = [
      margins.left,
      margins.top,
      1 - margins.left - margins.right,
      1 - margins.top - margins.bottom,
    ];
    updateObject(object.id, (o) =>
      o.image
        ? {
            ...o,
            scale: [
              o.scale[0] * (crop[2] / c[2]),
              o.scale[1] * (crop[3] / c[3]),
              o.scale[2],
            ],
            image: { ...o.image, edit: { ...o.image.edit, crop } },
          }
        : o,
    );
  }
  function resetCrop() {
    if (!object?.image) return;
    const c = object.image.edit?.crop ?? [0, 0, 1, 1];
    updateObject(object.id, (o) =>
      o.image
        ? {
            ...o,
            scale: [o.scale[0] / c[2], o.scale[1] / c[3], o.scale[2]],
            image: {
              ...o.image,
              edit: { ...o.image.edit, crop: [0, 0, 1, 1], straighten: 0 },
            },
          }
        : o,
    );
  }
  function resetImageEdits() {
    if (!object?.image) return;
    const c = object.image.edit?.crop ?? [0, 0, 1, 1];
    updateObject(object.id, (o) =>
      o.image
        ? {
            ...o,
            scale: [o.scale[0] / c[2], o.scale[1] / c[3], o.scale[2]],
            image: { ...o.image, edit: undefined },
          }
        : o,
    );
    setImageSelection(null);
    setImageTool("normal");
  }
  function addAdjustment(kind: AdjustmentKind) {
    if (!object?.image) return;
    const next: ImageAdjustment = {
      id: id(),
      kind,
      value: adjustmentDefault(kind),
      enabled: true,
    };
    updateImageEdit(object.id, (e) => ({
      ...e,
      adjustments: [...(e?.adjustments ?? []), next],
    }));
  }
  function updateAdjustment(
    aid: string,
    fn: (a: ImageAdjustment) => ImageAdjustment,
  ) {
    if (!object?.image) return;
    updateImageEdit(object.id, (e) => ({
      ...e,
      adjustments: (e?.adjustments ?? []).map((a) =>
        a.id === aid ? fn(a) : a,
      ),
    }));
  }
  function removeAdjustment(aid: string) {
    if (!object?.image) return;
    updateImageEdit(object.id, (e) => ({
      ...e,
      adjustments: (e?.adjustments ?? []).filter((a) => a.id !== aid),
    }));
  }
  function separateSelection() {
    const source = history.current.objects.find((o) => o.id === selected),
      selection = imageSelection;
    if (!source?.image || !selection || selection.length < 3) return;
    const edit = source.image.edit ?? {},
      original: Model = {
        ...source,
        image: {
          ...source.image,
          edit: { ...edit, holes: [...(edit.holes ?? []), selection] },
        },
      },
      copy: Model = {
        ...source,
        id: id(),
        name: (source.name + " selection").slice(0, 100),
        layers: source.layers.map((l) => ({
          ...l,
          id: id(),
          dabs: l.dabs.map((d) => ({ ...d })),
        })),
        image: {
          ...source.image,
          edit: { ...edit, clip: selection },
        },
      },
      p = history.current;
    if (
      commit({
        ...p,
        objects: p.objects
          .map((o) => (o.id === source.id ? original : o))
          .concat(copy),
      })
    ) {
      setImageSelection(null);
      choose(copy);
      setMode("shape");
      setTransformTool("move");
      setPanel("transform");
      notify("Selection separated. Drag it to position it in space.");
    }
  }
  function resetView(p: Project) {
    view.current?.cancelPath();
    setImageTool("normal");
    setImageSelection(null);
    view.current?.stopJourney();
    setPlaying(false);
    setSpatialTool("normal");
    setPickedStroke(null);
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
        journal,
        endDraft,
        setOrientation,
        setPickedStroke,
        (oid, lid, sid, du, dv) => moveStroke(oid, lid, sid, du, dv),
        (o) =>
          commit({
            ...history.current,
            objects: [...history.current.objects, o],
          }),
        appendImageMask,
        (_oid, points) => setImageSelection(points),
        applyWarp,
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
      .then(async (w) => {
        if (!mounted) return;
        if (w) {
          applyWorkspace(w);
          setSaved(true);
          try {
            const draft = await recoverStrokeDraft(w);
            if (mounted && draft) setRecoveredDraft(draft);
          } catch {
            if (mounted)
              notify(
                "An interrupted stroke could not be recovered. Saved artwork is intact.",
              );
          }
          if (w.recovered)
            notify("Recovered an earlier verified save. Check your artwork.");
          if (w.migrationWarning)
            notify(
              "Some older projects could not be copied to native storage. Their original files are retained; retry after reopening.",
            );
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
        if (mounted) setRecoveryBlocked(true);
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
    const flush = () => {
      if (document.visibilityState === "hidden") view.current?.flushDraft(true);
    };
    document.addEventListener("visibilitychange", flush);
    return () => document.removeEventListener("visibilitychange", flush);
  }, []);
  useEffect(() => {
    if (selected && activeLayer)
      activeLayers.current.set(selected, activeLayer);
  }, [selected, activeLayer]);
  useEffect(() => {
    setExpanded(false);
  }, [panel]);
  useEffect(() => {
    view.current?.invalidate();
  }, [mode, cut, cutX, prefs, selected, project, spatialTool, pickedStroke]);
  useEffect(() => {
    view.current?.sync(history.current);
  }, [prefs.eco]);
  useEffect(() => {
    view.current?.cancelGuide();
  }, [mode, selected, activeLayer, brush.tool, panel, focus]);
  useEffect(() => {
    const back = () => {
      if (view.current?.hasPendingPath()) {
        notify("Finish or cancel the current 3D path first.");
        return true;
      }
      if (busy || recoveryBlocked || storageError || recoveredDraft)
        return true;
      if (gallery) return galleryBack.current?.() ?? false;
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
        if (gallery) {
          if (!galleryBack.current?.()) setGallery(false);
        } else back();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      delete window.LolichanBack;
    };
  }, [
    gallery,
    focus,
    panel,
    busy,
    recoveryBlocked,
    storageError,
    recoveredDraft,
  ]);
  async function openGallery() {
    if (!canLeavePath()) return;
    setImageTool("normal");
    setImageSelection(null);
    setPlaying(false);
    view.current?.cancelInteraction();
    setPanel(null);
    setGallery(true);
    try {
      const thumb = view.current?.thumbnail();
      if (thumb) await saveThumbnail(workspace.current, thumb).catch(() => {});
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
  async function restoreVersion(number: number) {
    try {
      const p = await readVersion(workspace.current, number);
      await switchWorkspace({
        id: id(),
        project: { ...p, name: p.name + " · recovered copy" },
      });
    } catch {
      notify(
        "That revision could not be recovered. Existing artwork is unchanged.",
      );
    }
  }
  function duplicateProject() {
    void switchWorkspace({
      id: id(),
      project: { ...history.current, name: history.current.name + " copy" },
    });
  }
  function canLeavePath() {
    if (view.current?.hasPendingPath()) {
      notify("Finish or cancel the current 3D path first.");
      return false;
    }
    return true;
  }
  function undo() {
    if (!canLeavePath()) return;
    setPickedStroke(null);
    if (!history.canUndo) return;
    view.current?.cancelInteraction();
    const p = history.undo();
    saveLater(p);
    display(p);
  }
  function redo() {
    if (!canLeavePath()) return;
    setPickedStroke(null);
    if (!history.canRedo) return;
    view.current?.cancelInteraction();
    const p = history.redo();
    saveLater(p);
    display(p);
  }
  function togglePanel(p: Panel) {
    if (view.current?.hasPendingPath() && p !== "spatial") {
      notify("Finish or cancel the current 3D path first.");
      return;
    }
    view.current?.stopJourney();
    setPlaying(false);
    setPanel((old) => (old === p ? null : p));
  }
  function tool(t: DrawingTool) {
    if (!canLeavePath()) return;
    view.current?.cancelPath();
    if (spatialTool !== "normal") {
      setSpatialTool("normal");
      setPickedStroke(null);
      setBrush((b) => ({ ...b, tool: t }));
      setPanel(null);
      return;
    }
    if (brush.tool === t) {
      togglePanel("brush");
      return;
    }
    setBrush((b) => {
      if (b.tool === "erase") eraserSize.current = b.size;
      else penSize.current = b.size;
      return {
        ...b,
        tool: t,
        size: t === "erase" ? eraserSize.current : penSize.current,
      };
    });
    setPanel(null);
  }
  function addCanvas(depth = 0.75) {
    const p = history.current;
    if (p.objects.filter((o) => !o.ink).length >= 32) {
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
    if (!canLeavePath()) return;
    setImageTool("normal");
    setImageSelection(null);
    view.current?.cancelPath();
    setSpatialTool("normal");
    setPickedStroke(null);
    setPlaying(false);
    view.current?.cancelInteraction();
    setPanel(null);
    if (m === "view" && mode === "view") {
      setMode(previousMode.current);
      return;
    }
    if (m === "view") previousMode.current = mode;
    setMode(m);
    if (m === "shape") setTransformTool("select");
    if (m === "sketch") {
      const o =
        history.current.objects.find(
          (o) => o.id === selected && o.shape === "sketch",
        ) ??
        history.current.objects.find((o) => o.shape === "sketch" && o.visible);
      if (o) {
        if (o.id !== selected) choose(o);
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
        if (o.id !== selected) choose(o);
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
    if (p.objects.filter((o) => !o.ink).length >= 32) {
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
  function moveStroke(
    oid: string,
    lid: string,
    sid: string,
    du: number,
    dv: number,
  ) {
    const o = history.current.objects.find((o) => o.id === oid),
      l = o?.layers.find((l) => l.id === lid);
    if (!l || l.locked || !l.visible) return;
    const dabs = translateStroke(l.dabs, sid, du, dv);
    if (dabs !== l.dabs)
      updateObject(oid, (o) => ({
        ...o,
        layers: o.layers.map((l) => (l.id === lid ? { ...l, dabs } : l)),
      }));
  }
  function nudgeStroke(du: number, dv: number) {
    if (pickedStroke) moveStroke(selected, activeLayer, pickedStroke, du, dv);
  }
  async function importPicture(file: File) {
    setBusy(true);
    try {
      const image = await importIllustration(file),
        o = view.current?.createImageCanvas(image.width, image.height);
      if (!o) throw Error("Graphics unavailable.");
      o.name =
        file.name.replace(/\.[^.]+$/, "").slice(0, 100) || "Illustration";
      o.image = image;
      if (
        commit({ ...history.current, objects: [...history.current.objects, o] })
      ) {
        choose(o);
        setMode("sketch");
        setPanel(null);
        setGallery(false);
        notify("Image added to the scene.");
      }
    } catch (e) {
      notify(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function createRelief() {
    if (!object?.image) return;
    setBusy(true);
    try {
      const o = await imageRelief(object, reliefDepth);
      const copy = {
        ...o,
        id: id(),
        name: o.name + " relief",
        layers: o.layers.map((l) => ({ ...l, id: id() })),
      };
      const p = history.current;
      if (
        commit({
          ...p,
          objects: [
            ...p.objects.map((m) =>
              m.id === object.id ? { ...m, visible: false } : m,
            ),
            copy,
          ],
        })
      ) {
        choose(copy);
        setMode("shape");
        setPanel(null);
        notify("Textured relief created. Original image retained, hidden.");
      }
    } catch (e) {
      notify(String(e));
    } finally {
      setBusy(false);
    }
  }
  function addBookmark() {
    const pose = view.current?.cameraPose();
    if (!pose) return;
    const p = history.current,
      bookmarks = p.bookmarks ?? [];
    if (bookmarks.length >= 24) {
      notify("Camera view limit reached.");
      return;
    }
    commit({
      ...p,
      bookmarks: [
        ...bookmarks,
        { ...pose, id: id(), name: "View " + (bookmarks.length + 1) },
      ],
    });
  }
  function playJourney() {
    const poses = history.current.bookmarks ?? [];
    if (poses.length < 2) return;
    setPanel(null);
    setPlaying(true);
    view.current?.playJourney(poses, journeySeconds, () => setPlaying(false));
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
      if (!recoveryBlocked) await persist(history.current);
      const w = { id: id(), project: p };
      await saveWorkspace(w);
      applyWorkspace(w);
      setSaved(true);
      setGallery(false);
      setRecoveryBlocked(false);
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
        await view.current.readyImages();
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
  const modeLabel = modeItems.find((m) => m.mode === mode)?.label ?? "Paint";
  return (
    <main
      class={
        "studio " +
        (profile === "assisted"
          ? "assisted "
          : profile === "precision"
            ? "precision "
            : "") +
        (prefs.lowerTools !== false ? "lower-tools " : "") +
        (prefs.left ? "left-rail " : "right-rail ") +
        (focus ? "focus-mode " : "") +
        (prefs.paper ? "paper" : "slate")
      }
    >
      <div
        class="editor-surface"
        inert={gallery || recoveryBlocked || !!recoveredDraft}
        aria-hidden={
          gallery || recoveryBlocked || recoveredDraft ? "true" : undefined
        }
      >
        <div class="artwork">
          <canvas ref={canvas} aria-label="Interactive 3D artwork viewport" />
          <div class="precision-cursor" aria-hidden="true" />
          {mode === "sketch" && spatialTool === "path" && !gallery && (
            <div
              class="path-controls glass"
              role="group"
              aria-label="3D path controls"
            >
              <div class="path-depth">
                <IconButton
                  icon="minus"
                  label="Decrease point depth"
                  onClick={() => setPathDepth((v) => Math.max(-10, v - 0.5))}
                />
                <span>Depth {pathDepth.toFixed(1)}</span>
                <IconButton
                  icon="plus"
                  label="Increase point depth"
                  onClick={() => setPathDepth((v) => Math.min(10, v + 0.5))}
                />
              </div>
              <div class="path-actions">
                <IconButton
                  icon="undo"
                  label="Undo path point"
                  onClick={() => view.current?.undoPathPoint()}
                />
                <Action icon="check" onClick={() => view.current?.finishPath()}>
                  Finish path
                </Action>
                <IconButton
                  icon="close"
                  label="Cancel path"
                  onClick={() => {
                    view.current?.cancelPath();
                    setSpatialTool("normal");
                  }}
                />
              </div>
            </div>
          )}
          {playing && (
            <button
              class="journey-stop"
              onClick={() => {
                view.current?.stopJourney();
                setPlaying(false);
              }}
            >
              Stop journey
            </button>
          )}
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
                aria-label={
                  storageError
                    ? "Save failed"
                    : saved
                      ? "Saved on this device"
                      : "Saving"
                }
                title={
                  storageError
                    ? "Save failed"
                    : saved
                      ? "Saved on this device"
                      : "Saving"
                }
              >
                {storageError ? (
                  <Icon name="warning" size={14} />
                ) : saved && !draftActive ? (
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
            {icon(
              "brush",
              "Focus tools",
              () => setFocusTools((v) => !v),
              focusTools,
            )}
            {icon("exitFocus", "Exit focus mode", () => {
              setFocus(false);
              setFocusTools(false);
              setPanel(null);
            })}
          </div>
        ) : (
          <>
            {mode === "shape" && object && (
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
            )}
            <button
              class="orientation"
              aria-label="Standard views"
              title="Standard views"
              onClick={() => togglePanel("view")}
            >
              <svg viewBox="0 0 56 56" aria-hidden="true">
                {orientation.map(([x, y], i) => (
                  <g
                    key={i}
                    stroke={["#bf6868", "#6b9b80", "#6b8ebd"][i]}
                    fill="none"
                    strokeWidth="1.8"
                  >
                    <line x1="28" y1="28" x2={28 + x} y2={28 + y} />
                    <circle
                      cx={28 + x}
                      cy={28 + y}
                      r="2.5"
                      fill={["#bf6868", "#6b9b80", "#6b8ebd"][i]}
                    />
                    <text
                      x={Math.max(
                        7,
                        Math.min(
                          49,
                          28 + x * 1.08 + (Math.hypot(x, y) < 4 ? 8 : 0),
                        ),
                      )}
                      y={Math.max(
                        9,
                        Math.min(
                          48,
                          31 + y * 1.08 + (Math.hypot(x, y) < 4 ? 7 : 0),
                        ),
                      )}
                      fill={["#a25353", "#4d7960", "#5275a9"][i]}
                      stroke="none"
                      fontSize="8"
                      textAnchor="middle"
                    >
                      {["X", "Y", "Z"][i]}
                    </text>
                  </g>
                ))}
              </svg>
            </button>
            <div class="tool-rail glass" aria-label="Contextual tools">
              {drawing && (
                <>
                  {tools.slice(0, 3).map((t) => (
                    <IconButton
                      key={t.tool}
                      icon={t.icon}
                      label={t.label}
                      onClick={() => tool(t.tool)}
                      active={brush.tool === t.tool}
                    />
                  ))}
                  {icon(
                    brush.tool === "rectangle"
                      ? "rectangle"
                      : brush.tool === "ellipse"
                        ? "ellipse"
                        : "objects",
                    "More drawing tools",
                    () => togglePanel("shapes"),
                    panel === "shapes" ||
                      brush.tool === "rectangle" ||
                      brush.tool === "ellipse" ||
                      spatialTool !== "normal",
                  )}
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
                  {(mode === "inside" || mode === "draw") &&
                    object?.shape !== "sketch" &&
                    icon(
                      "inside",
                      "Cutaway settings",
                      () => {
                        if (mode !== "inside") setMode("inside");
                        togglePanel("inside");
                      },
                      panel === "inside",
                    )}
                </>
              )}
              {mode === "sketch" && spatialTool !== "normal" && (
                <button
                  class="spatial-active"
                  aria-label={
                    spatialTool === "select"
                      ? "Selected stroke actions"
                      : spatialTool === "ink"
                        ? "3D ink settings"
                        : "3D path settings"
                  }
                  onClick={() =>
                    togglePanel(
                      spatialTool === "select" ? "strokeEdit" : "spatial",
                    )
                  }
                >
                  {spatialTool === "ink"
                    ? "3D ink"
                    : spatialTool === "path"
                      ? "3D path"
                      : "Select"}
                </button>
              )}
              {imageTool !== "normal" && object?.image && (
                <button
                  class="image-tool-active"
                  aria-label="Image edit controls"
                  onClick={() => setPanel("imageEdit")}
                >
                  {imageTool === "maskHide"
                    ? "Mask −"
                    : imageTool === "maskReveal"
                      ? "Mask +"
                      : imageTool === "lasso"
                        ? "Lasso"
                        : "Warp"}
                </button>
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
                </>
              )}
            </div>
            <div class="view-rail glass">
              {(profile === "assisted" || prefs.pinNav || mode === "view") && (
                <>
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
                </>
              )}
              {icon(
                "orbit",
                "Navigation",
                () => changeMode("view"),
                mode === "view",
              )}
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
            <nav class="mode-dock glass" aria-label="Editing modes">
              {modeItems.map((m) => (
                <button
                  key={m.mode}
                  class={
                    "mode-button " +
                    (mode === m.mode || (m.mode === "draw" && mode === "inside")
                      ? "active"
                      : "")
                  }
                  aria-label={m.label}
                  aria-pressed={
                    mode === m.mode || (m.mode === "draw" && mode === "inside")
                  }
                  onClick={() => changeMode(m.mode)}
                >
                  <Icon name={m.icon} size={22} />
                  <span>{m.label}</span>
                </button>
              ))}
              <div class="dock-divider" />
              <button
                class={
                  "mode-button profile-button " +
                  (panel === "profile" ? "active" : "")
                }
                aria-label="Workspace profile"
                onClick={() => togglePanel("profile")}
              >
                <Icon name="target" size={21} />
                <span>
                  {profile === "standard"
                    ? "Standard"
                    : profile === "assisted"
                      ? "Assist"
                      : "Precision"}
                </span>
              </button>
            </nav>
          </>
        )}
        {focus && focusTools && drawing && (
          <div class="focus-palette glass">
            {icon(
              "brush",
              "Brush",
              () => tool("brush"),
              brush.tool === "brush",
            )}
            {icon(
              "erase",
              "Eraser",
              () => tool("erase"),
              brush.tool === "erase",
            )}
            {icon(
              "line",
              "Straight line",
              () => tool("line"),
              brush.tool === "line",
            )}
            {icon("paint", "Brush settings", () => togglePanel("brush"))}
          </div>
        )}
        {panel && (!focus || focusTools) && !gallery && (
          <button
            class="inspector-dismiss"
            aria-label="Dismiss inspector"
            onClick={() => setPanel(null)}
          />
        )}
        {panel && (!focus || focusTools) && !gallery && (
          <aside
            class={"inspector " + (expanded ? "expanded" : "")}
            aria-label={titles[panel]}
          >
            <div class="sheet-handle" />
            <div class="inspector-header">
              <div>
                <h2>{titles[panel]}</h2>
              </div>
              <div class="sheet-actions">
                <IconButton
                  icon={expanded ? "down" : "up"}
                  label={expanded ? "Collapse panel" : "Expand panel"}
                  onClick={() => setExpanded((v) => !v)}
                />
                <IconButton
                  icon="close"
                  label="Close panel"
                  onClick={() => setPanel(null)}
                />
              </div>
            </div>
            <div class="inspector-body">
              {panel === "profile" && (
                <>
                  <div
                    class="profile-switch"
                    role="group"
                    aria-label="Choose workspace profile"
                  >
                    {(["standard", "assisted", "precision"] as const).map(
                      (p) => (
                        <button
                          key={p}
                          aria-pressed={profile === p}
                          class={profile === p ? "active" : ""}
                          onClick={() => {
                            pref({ profile: p, assist: p === "assisted" });
                            setPanel(null);
                          }}
                        >
                          {p[0].toUpperCase() + p.slice(1)}
                        </button>
                      ),
                    )}
                  </div>
                  <Action icon="settings" onClick={() => setPanel("access")}>
                    Workspace preferences
                  </Action>
                </>
              )}
              {panel === "shapes" && (
                <>
                  <div class="shape-grid">
                    {tools.slice(2).map((t) => (
                      <button
                        class="shape-tile"
                        key={t.tool}
                        onClick={() => {
                          tool(t.tool);
                          setPanel(null);
                        }}
                      >
                        <Icon name={t.icon} size={28} />
                        {t.label}
                      </button>
                    ))}
                  </div>
                  {mode === "sketch" && (
                    <div class="action-grid">
                      <Action
                        icon="target"
                        onClick={() => {
                          view.current?.cancelPath();
                          setSpatialTool("select");
                          setPickedStroke(null);
                          setPanel(null);
                        }}
                      >
                        Select strokes
                      </Action>
                      <Action icon="brush" onClick={() => setPanel("spatial")}>
                        3D ink
                      </Action>
                      {spatialTool === "select" && (
                        <Action
                          icon="move"
                          onClick={() => setPanel("strokeEdit")}
                        >
                          Edit selected stroke
                        </Action>
                      )}
                    </div>
                  )}
                </>
              )}
              {panel === "spatial" && (
                <>
                  <Range
                    title="Depth along stroke"
                    min={-6}
                    max={6}
                    step={0.25}
                    value={inkDepth}
                    change={setInkDepth}
                  />
                  <p class="muted">
                    Draw a solid line through space. Positive depth recedes,
                    negative depth comes forward. Orbit to see the result.
                  </p>
                  <Action
                    icon="brush"
                    primary
                    onClick={() => {
                      view.current?.cancelPath();
                      setSpatialTool("ink");
                      setPanel(null);
                    }}
                  >
                    Draw 3D ink
                  </Action>
                  <Action
                    icon="line"
                    onClick={() => {
                      view.current?.cancelPath();
                      setSpatialTool("path");
                      setPathDepth(0);
                      setPanel(null);
                    }}
                  >
                    Place 3D path points
                  </Action>
                  <p class="muted">
                    Set depth between taps to create an arbitrary spatial curve
                    without multitouch.
                  </p>
                </>
              )}
              {panel === "strokeEdit" && (
                <>
                  <p class="muted">
                    Tap or drag an ink stroke on the active canvas to select and
                    move it. New strokes are individually editable.
                  </p>
                  <div class="action-grid">
                    <Action
                      icon="arrowLeft"
                      disabled={!pickedStroke}
                      onClick={() => nudgeStroke(-0.02, 0)}
                    >
                      Move left
                    </Action>
                    <Action
                      icon="arrowRight"
                      disabled={!pickedStroke}
                      onClick={() => nudgeStroke(0.02, 0)}
                    >
                      Move right
                    </Action>
                    <Action
                      icon="up"
                      disabled={!pickedStroke}
                      onClick={() => nudgeStroke(0, 0.02)}
                    >
                      Move up
                    </Action>
                    <Action
                      icon="down"
                      disabled={!pickedStroke}
                      onClick={() => nudgeStroke(0, -0.02)}
                    >
                      Move down
                    </Action>
                    <Action
                      icon="trash"
                      disabled={
                        !pickedStroke || !currentLayer || currentLayer.locked
                      }
                      onClick={() => {
                        if (
                          pickedStroke &&
                          currentLayer &&
                          !currentLayer.locked
                        ) {
                          updateLayer(currentLayer.id, (l) => ({
                            ...l,
                            dabs: l.dabs.filter(
                              (d) => d.strokeId !== pickedStroke,
                            ),
                          }));
                          setPickedStroke(null);
                        }
                      }}
                    >
                      Delete stroke
                    </Action>
                  </div>
                </>
              )}
              {panel === "journey" && (
                <>
                  <Action icon="plus" primary onClick={addBookmark}>
                    Save current view
                  </Action>
                  <Range
                    title="Seconds per transition"
                    min={1}
                    max={8}
                    step={0.5}
                    value={journeySeconds}
                    change={setJourneySeconds}
                  />
                  <div class="item-list">
                    {(project.bookmarks ?? []).map((b) => (
                      <div class="object-row" key={b.id}>
                        <button
                          class="row-main"
                          onClick={() => {
                            view.current?.showPose(b);
                            setPanel(null);
                          }}
                        >
                          <Icon name="orbit" />
                          {b.name}
                        </button>
                        {icon("trash", "Remove " + b.name, () =>
                          commit({
                            ...history.current,
                            bookmarks: (history.current.bookmarks ?? []).filter(
                              (x) => x.id !== b.id,
                            ),
                          }),
                        )}
                      </div>
                    ))}
                  </div>
                  <Action
                    icon="orbit"
                    primary
                    disabled={(project.bookmarks?.length ?? 0) < 2}
                    onClick={playJourney}
                  >
                    Play journey
                  </Action>
                </>
              )}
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
                    <Action
                      icon="image"
                      onClick={() => imageFile.current?.click()}
                    >
                      Import PNG / JPG
                    </Action>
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
                  <Action icon="orbit" onClick={() => setPanel("journey")}>
                    Camera journey
                  </Action>
                  <div class="standard-views">
                    {(
                      [
                        "front",
                        "back",
                        "left",
                        "right",
                        "top",
                        "bottom",
                      ] as const
                    ).map((axis) => (
                      <button
                        key={axis}
                        onClick={() => view.current?.standardView(axis)}
                      >
                        {axis[0].toUpperCase() + axis.slice(1)}
                      </button>
                    ))}
                  </div>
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
                  <Action
                    icon="image"
                    onClick={() => imageFile.current?.click()}
                  >
                    Import PNG / JPG
                  </Action>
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
              {panel === "imageEdit" && object?.image && (
                <>
                  <div
                    class="image-tabs"
                    role="tablist"
                    aria-label="Image editing tools"
                  >
                    {(
                      [
                        ["crop", "Crop"],
                        ["mask", "Mask"],
                        ["select", "Select"],
                        ["warp", "Warp"],
                        ["adjust", "Adjust"],
                        ["layers", "Layers"],
                      ] as const
                    ).map(([section, label]) => (
                      <button
                        key={section}
                        role="tab"
                        aria-selected={imageSection === section}
                        class={imageSection === section ? "active" : ""}
                        onClick={() => setImageSection(section)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {imageSection === "crop" && (
                    <>
                      <p class="muted">
                        Crop and straighten are non-destructive. The original
                        image stays embedded in the project.
                      </p>
                      <Range
                        title="Crop left"
                        min={0}
                        max={0.9}
                        step={0.01}
                        value={cropMargins.left}
                        change={(v) => setCropMargin("left", v)}
                      />
                      <Range
                        title="Crop right"
                        min={0}
                        max={0.9}
                        step={0.01}
                        value={cropMargins.right}
                        change={(v) => setCropMargin("right", v)}
                      />
                      <Range
                        title="Crop top"
                        min={0}
                        max={0.9}
                        step={0.01}
                        value={cropMargins.top}
                        change={(v) => setCropMargin("top", v)}
                      />
                      <Range
                        title="Crop bottom"
                        min={0}
                        max={0.9}
                        step={0.01}
                        value={cropMargins.bottom}
                        change={(v) => setCropMargin("bottom", v)}
                      />
                      <Range
                        title="Straighten"
                        min={-45}
                        max={45}
                        step={0.5}
                        value={imageEdit?.straighten ?? 0}
                        change={(v) =>
                          updateImageEdit(object.id, (e) => ({
                            ...e,
                            straighten: v,
                          }))
                        }
                      />
                      <Action icon="rotate" onClick={resetCrop}>
                        Reset crop
                      </Action>
                    </>
                  )}
                  {imageSection === "mask" && (
                    <>
                      <p class="muted">
                        Hide or reveal the source image without deleting pixels.
                        Paint layers remain untouched.
                      </p>
                      <Range
                        title="Mask brush size"
                        min={6}
                        max={96}
                        step={1}
                        value={maskSize}
                        change={setMaskSize}
                      />
                      <div class="action-grid">
                        <Action
                          icon="erase"
                          primary
                          onClick={() => {
                            setImageTool("maskHide");
                            setPanel(null);
                          }}
                        >
                          Hide brush
                        </Action>
                        <Action
                          icon="brush"
                          onClick={() => {
                            setImageTool("maskReveal");
                            setPanel(null);
                          }}
                        >
                          Reveal brush
                        </Action>
                        <Action
                          icon="trash"
                          disabled={!imageEdit?.mask?.length}
                          onClick={() =>
                            updateImageEdit(object.id, (e) => ({
                              ...e,
                              mask: [],
                            }))
                          }
                        >
                          Clear mask
                        </Action>
                      </div>
                    </>
                  )}
                  {imageSection === "select" && (
                    <>
                      <p class="muted">
                        Draw a lasso around part of the image, then separate
                        that region into its own movable spatial layer.
                      </p>
                      <div class="action-grid">
                        <Action
                          icon="target"
                          primary
                          onClick={() => {
                            setImageSelection(null);
                            setImageTool("lasso");
                            setPanel(null);
                          }}
                        >
                          Draw lasso
                        </Action>
                        <Action
                          icon="copy"
                          disabled={
                            !imageSelection || imageSelection.length < 3
                          }
                          onClick={separateSelection}
                        >
                          Separate selection
                        </Action>
                        <Action
                          icon="close"
                          disabled={!imageSelection}
                          onClick={() => setImageSelection(null)}
                        >
                          Clear selection
                        </Action>
                        <Action
                          icon="rotate"
                          disabled={
                            !imageEdit?.holes?.length && !imageEdit?.clip
                          }
                          onClick={() =>
                            updateImageEdit(object.id, (e) => ({
                              ...e,
                              clip: undefined,
                              holes: [],
                            }))
                          }
                        >
                          Restore cut regions
                        </Action>
                      </div>
                    </>
                  )}
                  {imageSection === "warp" && (
                    <>
                      <p class="muted">
                        Drag the four corner handles directly on the artwork for
                        perspective correction or free distortion.
                      </p>
                      <div class="action-grid">
                        <Action
                          icon="move"
                          primary
                          onClick={() => {
                            setImageTool("warp");
                            setPanel(null);
                          }}
                        >
                          Edit corners
                        </Action>
                        <Action
                          icon="arrowLeft"
                          onClick={() =>
                            updateImageEdit(object.id, (e) => ({
                              ...e,
                              warp: [
                                [0.08, 0.94],
                                [1, 1],
                                [1, 0],
                                [0.08, 0.06],
                              ],
                            }))
                          }
                        >
                          Perspective left
                        </Action>
                        <Action
                          icon="arrowRight"
                          onClick={() =>
                            updateImageEdit(object.id, (e) => ({
                              ...e,
                              warp: [
                                [0, 1],
                                [0.92, 0.94],
                                [0.92, 0.06],
                                [0, 0],
                              ],
                            }))
                          }
                        >
                          Perspective right
                        </Action>
                        <Action
                          icon="rotate"
                          disabled={!imageEdit?.warp}
                          onClick={() =>
                            updateImageEdit(object.id, (e) => ({
                              ...e,
                              warp: undefined,
                            }))
                          }
                        >
                          Reset warp
                        </Action>
                      </div>
                    </>
                  )}
                  {imageSection === "adjust" && (
                    <>
                      <p class="muted">
                        Adjustments are applied as an editable stack from top to
                        bottom. Disable or remove any step without changing the
                        source.
                      </p>
                      <div class="adjustment-add">
                        {(
                          [
                            "brightness",
                            "contrast",
                            "saturation",
                            "hue",
                            "blur",
                            "grayscale",
                            "sepia",
                          ] as AdjustmentKind[]
                        ).map((kind) => (
                          <button
                            key={kind}
                            onClick={() => addAdjustment(kind)}
                          >
                            + {kind[0].toUpperCase() + kind.slice(1)}
                          </button>
                        ))}
                      </div>
                      <div class="adjustment-stack">
                        {(imageEdit?.adjustments ?? []).map((a, index) => {
                          const [min, max, step] = adjustmentRange(a.kind);
                          return (
                            <div class="adjustment-card" key={a.id}>
                              <div class="adjustment-head">
                                <strong>
                                  {index + 1}.{" "}
                                  {a.kind[0].toUpperCase() + a.kind.slice(1)}
                                </strong>
                                <div>
                                  <button
                                    class={a.enabled ? "active" : ""}
                                    aria-label={
                                      (a.enabled ? "Disable " : "Enable ") +
                                      a.kind
                                    }
                                    onClick={() =>
                                      updateAdjustment(a.id, (x) => ({
                                        ...x,
                                        enabled: !x.enabled,
                                      }))
                                    }
                                  >
                                    {a.enabled ? "On" : "Off"}
                                  </button>
                                  <IconButton
                                    icon="trash"
                                    label={"Remove " + a.kind}
                                    onClick={() => removeAdjustment(a.id)}
                                  />
                                </div>
                              </div>
                              <Range
                                title={
                                  a.kind[0].toUpperCase() +
                                  a.kind.slice(1) +
                                  " amount"
                                }
                                min={min}
                                max={max}
                                step={step}
                                value={a.value}
                                change={(value) =>
                                  updateAdjustment(a.id, (x) => ({
                                    ...x,
                                    value,
                                  }))
                                }
                              />
                            </div>
                          );
                        })}
                      </div>
                      <Action
                        icon="trash"
                        disabled={!imageEdit?.adjustments?.length}
                        onClick={() =>
                          updateImageEdit(object.id, (e) => ({
                            ...e,
                            adjustments: [],
                          }))
                        }
                      >
                        Clear adjustments
                      </Action>
                    </>
                  )}
                  {imageSection === "layers" && (
                    <>
                      <Range
                        title="Image opacity"
                        min={0}
                        max={1}
                        step={0.05}
                        value={imageEdit?.opacity ?? 1}
                        change={(opacity) =>
                          updateImageEdit(object.id, (e) => ({ ...e, opacity }))
                        }
                      />
                      {currentLayer && (
                        <>
                          <Range
                            title="Paint layer opacity"
                            min={0}
                            max={1}
                            step={0.05}
                            value={currentLayer.opacity}
                            change={(opacity) =>
                              updateLayer(currentLayer.id, (l) => ({
                                ...l,
                                opacity,
                              }))
                            }
                          />
                          <div
                            class="blend-picker"
                            role="group"
                            aria-label="Paint layer blend mode"
                          >
                            {(
                              [
                                "normal",
                                "multiply",
                                "screen",
                                "overlay",
                                "soft-light",
                              ] as BlendMode[]
                            ).map((blend) => (
                              <button
                                key={blend}
                                class={
                                  (currentLayer.blend ?? "normal") === blend
                                    ? "active"
                                    : ""
                                }
                                aria-pressed={
                                  (currentLayer.blend ?? "normal") === blend
                                }
                                onClick={() =>
                                  updateLayer(currentLayer.id, (l) => ({
                                    ...l,
                                    blend,
                                  }))
                                }
                              >
                                {blend === "soft-light"
                                  ? "Soft light"
                                  : blend[0].toUpperCase() + blend.slice(1)}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </>
                  )}
                  <Action icon="rotate" onClick={resetImageEdits}>
                    Reset all image edits
                  </Action>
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
                      {object.image && (
                        <>
                          <Action
                            icon="image"
                            primary
                            onClick={() => {
                              setImageSection("crop");
                              setPanel("imageEdit");
                            }}
                          >
                            Edit imported image
                          </Action>
                          <Range
                            title="Relief depth"
                            min={0.05}
                            max={1.5}
                            step={0.05}
                            value={reliefDepth}
                            change={setReliefDepth}
                          />
                          <Action
                            icon="box"
                            onClick={() => void createRelief()}
                          >
                            Create 3D relief
                          </Action>
                        </>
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
                      <div
                        class="blend-picker"
                        role="group"
                        aria-label="Layer blend mode"
                      >
                        {(
                          [
                            "normal",
                            "multiply",
                            "screen",
                            "overlay",
                            "soft-light",
                          ] as BlendMode[]
                        ).map((blend) => (
                          <button
                            key={blend}
                            class={
                              (currentLayer.blend ?? "normal") === blend
                                ? "active"
                                : ""
                            }
                            aria-pressed={
                              (currentLayer.blend ?? "normal") === blend
                            }
                            onClick={() =>
                              updateLayer(currentLayer.id, (l) => ({
                                ...l,
                                blend,
                              }))
                            }
                          >
                            {blend === "soft-light"
                              ? "Soft light"
                              : blend[0].toUpperCase() + blend.slice(1)}
                          </button>
                        ))}
                      </div>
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
                    label="Pin navigation controls"
                    checked={!!prefs.pinNav}
                    change={(v) => pref({ pinNav: v })}
                  />
                  <Toggle
                    label="Lower toolbars"
                    checked={prefs.lowerTools !== false}
                    change={(v) => pref({ lowerTools: v })}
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
          importImage={() => imageFile.current?.click()}
          duplicate={duplicateProject}
          versions={() => listVersions(workspace.current)}
          restoreVersion={(number) => void restoreVersion(number)}
          registerBack={(handler) => {
            galleryBack.current = handler;
          }}
          busy={busy}
        />
      )}
      {recoveredDraft && (
        <section
          class="recovery-screen"
          role="dialog"
          aria-modal="true"
          aria-label="Interrupted stroke"
        >
          <Icon name="file" size={36} />
          <h2>Interrupted drawing recovered</h2>
          <p>
            A recoverable part of your last stroke was saved before the
            interruption. Keep it or return to the last completed save.
          </p>
          <Action
            icon="check"
            primary
            onClick={() => {
              const p = recoveredDraft;
              if (commit(p)) setRecoveredDraft(null);
            }}
          >
            Keep recovered stroke
          </Action>
          <Action
            icon="close"
            onClick={() => {
              setBusy(true);
              void clearStrokeDraft(workspace.current)
                .then(() => setRecoveredDraft(null))
                .catch(() => notify("Unable to discard draft. Retry."))
                .finally(() => setBusy(false));
            }}
          >
            Discard interrupted stroke
          </Action>
        </section>
      )}
      {recoveryBlocked && (
        <section class="recovery-screen" role="alert">
          <Icon name="warning" size={36} />
          <h2>Artwork recovery needed</h2>
          <p>
            Your existing files have not been replaced. Close other editor tabs
            or update Android System WebView if required, then retry.
          </p>
          <Action icon="rotate" onClick={() => location.reload()} primary>
            Retry recovery
          </Action>
          <Action icon="folder" onClick={() => backupFile.current?.click()}>
            Open an external backup
          </Action>
        </section>
      )}
      {storageError && !recoveryBlocked && (
        <section class="save-warning" role="alert">
          <Icon name="warning" />
          <div>
            <strong>Changes not saved</strong>
            <small>Previous saved artwork is protected.</small>
          </div>
          <Action icon="rotate" onClick={() => saveLater(history.current)}>
            Retry
          </Action>
          <Action icon="export" onClick={() => void output("backup")}>
            Backup
          </Action>
        </section>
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
        {storageError
          ? "Save failed"
          : saved
            ? "Saved locally"
            : busy
              ? "Working"
              : "Saving"}
      </span>
      {!ready ? (
        <LaunchBrand />
      ) : (
        busy && (
          <div class="busy-overlay" role="status">
            <div class="spinner" />
            <span>Working…</span>
          </div>
        )
      )}
      <input
        ref={imageFile}
        hidden
        type="file"
        accept=".png,.jpg,.jpeg"
        onChange={(e) => {
          const f = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (f) void importPicture(f);
        }}
      />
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
