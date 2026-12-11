import { useEffect, useRef, useState } from "preact/hooks";
import {
  fresh,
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
import { save, load, download } from "../core/storage";
import {
  Viewport,
  type Brush,
  type Mode,
  type InputState,
} from "../engine/viewport";
import { importModel, exportGLB } from "../engine/interchange";
const shapes: Shape[] = [
  "sphere",
  "cube",
  "cylinder",
  "cone",
  "torus",
  "plane",
  "bowl",
];
const axes = ["X", "Y", "Z"] as const;
type Panel = "tools" | "objects" | "layers" | "settings" | "files";
export function App() {
  const history = useRef(new History(fresh()));
  const [project, setProject] = useState(history.current.current);
  const [selected, setSelected] = useState(project.objects[0].id);
  const [activeLayer, setLayer] = useState(project.objects[0].layers[0].id);
  const [mode, setMode] = useState<Mode>("draw");
  const [panel, setPanel] = useState<Panel | null>("tools");
  const [brush, setBrush] = useState<Brush>({
    color: "#e4ae82",
    size: 18,
    opacity: 1,
    erase: false,
    smoothing: 0.25,
  });
  const [assist, setAssist] = useState(false),
    [pan, setPan] = useState(false),
    [cut, setCut] = useState(false),
    [cutX, setCutX] = useState(0.1);
  const [status, setStatus] = useState("Ready"),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const pendingFocus = useRef<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null),
    view = useRef<Viewport | null>(null),
    file = useRef<HTMLInputElement>(null);
  const input = useRef<InputState>({
    mode,
    selected,
    layer: activeLayer,
    brush,
    pan,
    clip: null,
    assist,
  });
  const object = project.objects.find((o) => o.id === selected),
    currentLayer = object?.layers.find((l) => l.id === activeLayer);
  input.current = {
    mode,
    selected,
    layer: activeLayer,
    brush,
    pan,
    clip: mode === "inside" && cut ? cutX : null,
    assist,
  };
  function choose(o: Model) {
    setSelected(o.id);
    setLayer(o.layers[0]?.id ?? "");
  }
  function show(p: Project) {
    setProject(p);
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
    } catch (e) {
      setStatus(String(e));
      return false;
    }
    history.current.commit(p);
    show(p);
    return true;
  }
  function updateObject(oid: string, fn: (o: Model) => Model) {
    const p = history.current.current;
    return commit({
      ...p,
      objects: p.objects.map((o) => (o.id === oid ? fn(o) : o)),
    });
  }
  function updateLayer(lid: string, fn: (l: Layer) => Layer) {
    if (object)
      updateObject(object.id, (o) => ({
        ...o,
        layers: o.layers.map((l) => (l.id === lid ? fn(l) : l)),
      }));
  }
  function stroke(oid: string, lid: string, dabs: Dab[]) {
    const p = history.current.current;
    const count = p.objects.reduce(
      (n, o) => n + o.layers.reduce((n, l) => n + l.dabs.length, 0),
      0,
    );
    if (count + dabs.length > 250000) {
      setStatus("Paint limit reached. Undo or remove a layer.");
      return false;
    }
    return updateObject(oid, (o) => ({
      ...o,
      layers: o.layers.map((l) =>
        l.id === lid ? { ...l, dabs: [...l.dabs, ...dabs] } : l,
      ),
    }));
  }
  useEffect(() => {
    let mounted = true;
    load()
      .then((p) => {
        if (!mounted) return;
        if (p) {
          history.current.reset(p);
          show(p);
          setStatus("Recovered last project");
        }
      })
      .catch(() => {
        if (mounted) setStatus("Local recovery unavailable; export backups.");
      })
      .finally(() => {
        if (mounted) setReady(true);
      });
    return () => {
      mounted = false;
    };
  }, []);
  useEffect(() => {
    if (!canvas.current) return;
    try {
      const v = new Viewport(
        canvas.current,
        () => input.current,
        stroke,
        (oid) => {
          const o = history.current.current.objects.find((o) => o.id === oid);
          if (o) choose(o);
        },
        setStatus,
      );
      view.current = v;
      v.sync(history.current.current);
      return () => {
        view.current = null;
        v.dispose();
      };
    } catch (e) {
      setError("3D graphics unavailable: " + String(e));
    }
  }, []);
  useEffect(() => {
    try {
      view.current?.sync(project);
      if (pendingFocus.current) {
        view.current?.focus(pendingFocus.current);
        pendingFocus.current = null;
      }
    } catch (e) {
      setError("Unable to render this project: " + String(e));
    }
  }, [project]);
  useEffect(() => view.current?.invalidate(), [mode, cut, cutX]);
  useEffect(() => {
    if (!ready) return;
    save(project)
      .then(() => setStatus("Saved locally"))
      .catch(() => setStatus("Storage unavailable — export a project backup."));
  }, [project, ready]);
  function add(shape: Shape) {
    if (project.objects.length >= 32) {
      setStatus("Mobile object limit reached.");
      return;
    }
    const o = model(shape);
    if (project.objects.length)
      o.position = [
        Math.max(...project.objects.map((m) => m.position[0])) + 2.5,
        0,
        0,
      ];
    pendingFocus.current = o.id;
    commit({ ...project, objects: [...project.objects, o] });
    choose(o);
    setMode("shape");
    setPanel("tools");
  }
  function addLayer() {
    if (!object || object.layers.length >= 8) {
      setStatus("Layer limit reached for this object.");
      return;
    }
    const l = layer("Layer " + (object.layers.length + 1));
    updateObject(object.id, (o) => ({ ...o, layers: [...o.layers, l] }));
    setLayer(l.id);
  }
  function moveLayer(lid: string, dir: number) {
    if (!object) return;
    const layers = [...object.layers],
      i = layers.findIndex((l) => l.id === lid),
      j = i + dir;
    if (i < 0 || j < 0 || j >= layers.length) return;
    [layers[i], layers[j]] = [layers[j], layers[i]];
    updateObject(object.id, (o) => ({ ...o, layers }));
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
    if (!object || project.objects.length >= 32) return;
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
    commit({ ...project, objects: [...project.objects, o] });
    choose(o);
  }
  async function openFile(f: File) {
    setBusy(true);
    try {
      if (/\.loli3d$/i.test(f.name)) {
        if (f.size > 40 * 1024 * 1024)
          throw Error("Project exceeds import limit.");
        const p = validate(JSON.parse(await f.text()));
        history.current.reset(p);
        show(p);
      } else {
        const objects = await importModel(f);
        const p = history.current.current;
        if (p.objects.length + objects.length > 32)
          throw Error("Mobile object limit reached.");
        commit({ ...p, objects: [...p.objects, ...objects] });
        choose(objects[0]);
        setMode("shape");
        setStatus("Mesh imported. Materials simplified; UVs retained.");
      }
      setPanel("objects");
    } catch (e) {
      setStatus(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function exportModel() {
    if (!view.current) return;
    setBusy(true);
    try {
      await download(await exportGLB(view.current.group), "artwork.glb");
      setStatus("GLB exported");
    } catch (e) {
      setStatus(String(e));
    } finally {
      setBusy(false);
    }
  }
  const button = (label: string, action: () => void, disabled = false) => (
    <button type="button" disabled={disabled} onClick={action}>
      {label}
    </button>
  );
  return (
    <main class={"studio " + (assist ? "assisted" : "")}>
      <header>
        <div class="brand">
          <span class="mark">L</span>
          <div>
            <strong>Lolichan3D</strong>
            <small>Creative studio</small>
          </div>
        </div>
        <div class="history">
          {button(
            "Undo",
            () => show(history.current.undo()),
            !history.current.canUndo,
          )}
          {button(
            "Redo",
            () => show(history.current.redo()),
            !history.current.canRedo,
          )}
          <button onClick={() => setPanel(panel === "files" ? null : "files")}>
            Project
          </button>
        </div>
      </header>
      <section class="workspace">
        <div class="viewport">
          <canvas ref={canvas} aria-label="Interactive 3D artwork viewport" />
          <div class="viewport-label">
            <span class="dot" />{" "}
            {mode === "draw"
              ? "Paint"
              : mode === "inside"
                ? "Interior"
                : mode === "view"
                  ? "Navigate"
                  : "Object"}{" "}
            · {object?.name ?? "No object"}
          </div>
          <div class="camera-controls">
            {button("＋", () => view.current?.zoom(0.85))}
            {button("−", () => view.current?.zoom(1.18))}
            {button("Focus", () => view.current?.focus(selected), !object)}
            {button("Home", () => view.current?.home())}
          </div>
          {error && (
            <div class="error" role="alert">
              {error}
            </div>
          )}
          <div class="tip">
            {mode === "draw" || mode === "inside"
              ? "Drag to paint · View to rotate"
              : mode === "view"
                ? "Drag to " + (pan ? "pan" : "orbit")
                : "Tap an object to select"}
          </div>
        </div>
        {panel && (
          <aside aria-label={panel}>
            <div class="panel-title">
              <h2>
                {panel === "tools"
                  ? {
                      draw: "Brush",
                      view: "Navigation",
                      shape: "Shape",
                      inside: "Interior",
                    }[mode]
                  : {
                      objects: "Objects",
                      layers: "Paint layers",
                      settings: "Accessibility",
                      files: "Project",
                    }[panel]}
              </h2>
              <button aria-label="Close panel" onClick={() => setPanel(null)}>
                Close
              </button>
            </div>
            {panel === "tools" && (
              <>
                {(mode === "draw" || mode === "inside") && (
                  <>
                    <div class="strip">
                      <button
                        class={!brush.erase ? "active" : ""}
                        onClick={() => setBrush({ ...brush, erase: false })}
                      >
                        Brush
                      </button>
                      <button
                        class={brush.erase ? "active" : ""}
                        onClick={() => setBrush({ ...brush, erase: true })}
                      >
                        Eraser
                      </button>
                      <label class="color">
                        Color
                        <input
                          type="color"
                          value={brush.color}
                          onInput={(e) =>
                            setBrush({ ...brush, color: e.currentTarget.value })
                          }
                        />
                      </label>
                    </div>
                    <Range
                      title="Size"
                      min={2}
                      max={90}
                      step={1}
                      value={brush.size}
                      change={(v) => setBrush({ ...brush, size: v })}
                    />
                    <Range
                      title="Opacity"
                      min={0.05}
                      max={1}
                      step={0.05}
                      value={brush.opacity}
                      change={(v) => setBrush({ ...brush, opacity: v })}
                    />
                    <Range
                      title="Stabilization"
                      min={0}
                      max={1}
                      step={0.1}
                      value={brush.smoothing}
                      change={(v) => setBrush({ ...brush, smoothing: v })}
                    />
                  </>
                )}
                {mode === "inside" && (
                  <>
                    <label class="check">
                      <input
                        type="checkbox"
                        checked={cut}
                        onChange={(e) => setCut(e.currentTarget.checked)}
                      />{" "}
                      Temporary cutaway
                    </label>
                    <Range
                      title="Cut position"
                      min={-2}
                      max={2}
                      step={0.1}
                      value={cutX}
                      change={setCutX}
                    />
                    <p class="hint">
                      A cutaway hides surfaces, not geometry. Add a bowl for a
                      real hollow interior.
                    </p>
                  </>
                )}
                {mode === "view" && (
                  <>
                    <div class="strip">
                      <button
                        class={!pan ? "active" : ""}
                        onClick={() => setPan(false)}
                      >
                        Orbit
                      </button>
                      <button
                        class={pan ? "active" : ""}
                        onClick={() => setPan(true)}
                      >
                        Pan
                      </button>
                    </div>
                    <div class="tiles">
                      {button("← Rotate", () => view.current?.rotate(-0.15, 0))}
                      {button("Rotate →", () => view.current?.rotate(0.15, 0))}
                      {button("↑ Tilt", () => view.current?.rotate(0, -0.15))}
                      {button("↓ Tilt", () => view.current?.rotate(0, 0.15))}
                    </div>
                  </>
                )}
                {mode === "shape" && (
                  <>
                    <p class="hint">Add a shape or a drawing plane.</p>
                    <div class="tiles">
                      {shapes.map((s) => (
                        <button key={s} onClick={() => add(s)}>
                          {s}
                        </button>
                      ))}
                    </div>
                    {object && (
                      <>
                        <h3>Transform · {object.name}</h3>
                        {(["position", "rotation", "scale"] as const).map(
                          (key) => (
                            <div key={key} class="transform">
                              <span>
                                {key === "rotation" ? "Rotation (°)" : key}
                              </span>
                              <div class="axes">
                                {axes.map((a, i) => (
                                  <label key={a}>
                                    {a}
                                    <input
                                      type="number"
                                      step={key === "rotation" ? 5 : 0.1}
                                      value={Number(
                                        (
                                          object[key][i] *
                                          (key === "rotation"
                                            ? 180 / Math.PI
                                            : 1)
                                        ).toFixed(2),
                                      )}
                                      onChange={(e) =>
                                        transform(
                                          key,
                                          i,
                                          e.currentTarget.valueAsNumber *
                                            (key === "rotation"
                                              ? Math.PI / 180
                                              : 1),
                                        )
                                      }
                                    />
                                  </label>
                                ))}
                              </div>
                            </div>
                          ),
                        )}
                        <div class="strip">
                          {button("Duplicate", duplicate)}
                          {button("Delete", () =>
                            commit({
                              ...project,
                              objects: project.objects.filter(
                                (o) => o.id !== selected,
                              ),
                            }),
                          )}
                        </div>
                      </>
                    )}
                  </>
                )}
              </>
            )}
            {panel === "objects" && (
              <>
                <div class="strip">
                  {button("Add shape", () => {
                    setMode("shape");
                    setPanel("tools");
                  })}
                  {button("Import", () => file.current?.click(), busy)}
                </div>
                <div class="items">
                  {project.objects.map((o) => (
                    <div
                      class={"item " + (selected === o.id ? "chosen" : "")}
                      key={o.id}
                    >
                      <button class="item-main" onClick={() => choose(o)}>
                        <span class="swatch" style={{ background: o.color }} />
                        {o.name}
                      </button>
                      <button
                        aria-label={(o.visible ? "Hide " : "Show ") + o.name}
                        onClick={() =>
                          updateObject(o.id, (m) => ({
                            ...m,
                            visible: !m.visible,
                          }))
                        }
                      >
                        {o.visible ? "Hide" : "Show"}
                      </button>
                    </div>
                  ))}
                </div>
                {object && (
                  <>
                    <label>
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
                    <label class="color">
                      Base color
                      <input
                        type="color"
                        value={object.color}
                        onChange={(e) =>
                          updateObject(object.id, (o) => ({
                            ...o,
                            color: e.currentTarget.value,
                          }))
                        }
                      />
                    </label>
                  </>
                )}
              </>
            )}
            {panel === "layers" && (
              <>
                {button("Add paint layer", addLayer, !object)}
                <div class="items">
                  {object?.layers
                    .slice()
                    .reverse()
                    .map((l) => (
                      <div
                        class={
                          "layer-item " + (activeLayer === l.id ? "chosen" : "")
                        }
                        key={l.id}
                      >
                        <div class="item">
                          <button
                            class="item-main"
                            onClick={() => setLayer(l.id)}
                          >
                            {l.name}
                          </button>
                          {button(l.visible ? "Hide" : "Show", () =>
                            updateLayer(l.id, (x) => ({
                              ...x,
                              visible: !x.visible,
                            })),
                          )}
                          {button(l.locked ? "Unlock" : "Lock", () =>
                            updateLayer(l.id, (x) => ({
                              ...x,
                              locked: !x.locked,
                            })),
                          )}
                        </div>
                      </div>
                    ))}
                </div>
                {currentLayer && (
                  <>
                    <label>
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
                    <div class="tiles">
                      {button("Move up", () => moveLayer(currentLayer.id, 1))}
                      {button("Move down", () =>
                        moveLayer(currentLayer.id, -1),
                      )}
                      {button(
                        "Clear marks",
                        () =>
                          updateLayer(currentLayer.id, (l) => ({
                            ...l,
                            dabs: [],
                          })),
                        currentLayer.locked,
                      )}
                      {button(
                        "Delete layer",
                        () => {
                          if (object)
                            updateObject(object.id, (o) => ({
                              ...o,
                              layers: o.layers.filter(
                                (l) => l.id !== currentLayer.id,
                              ),
                            }));
                        },
                        currentLayer.locked,
                      )}
                    </div>
                  </>
                )}
              </>
            )}
            {panel === "settings" && (
              <>
                <label class="check">
                  <input
                    type="checkbox"
                    checked={assist}
                    onChange={(e) => {
                      setAssist(e.currentTarget.checked);
                      if (e.currentTarget.checked)
                        setBrush((b) => ({ ...b, smoothing: 0.65 }));
                    }}
                  />{" "}
                  Assisted touch (larger buttons, slower camera)
                </label>
                <p class="hint">
                  All editing modes work with a single finger. Use dedicated
                  camera buttons and explicit modes rather than mandatory
                  gestures.
                </p>
              </>
            )}
            {panel === "files" && (
              <>
                <label>
                  Project name
                  <input
                    value={project.name}
                    onChange={(e) =>
                      commit({ ...project, name: e.currentTarget.value })
                    }
                  />
                </label>
                <div class="tiles">
                  {button("New project", () => {
                    if (
                      confirm(
                        "Replace the current workspace? Export a backup first.",
                      )
                    ) {
                      const p = fresh();
                      history.current.reset(p);
                      show(p);
                      view.current?.home();
                    }
                  })}
                  {button("Open / import", () => file.current?.click(), busy)}
                  {button(
                    "Save project file",
                    async () => {
                      setBusy(true);
                      try {
                        await download(
                          new Blob([JSON.stringify(project)], {
                            type: "application/json",
                          }),
                          "artwork.loli3d",
                        );
                        setStatus("Project exported");
                      } catch (e) {
                        setStatus(String(e));
                      } finally {
                        setBusy(false);
                      }
                    },
                    busy,
                  )}
                  {button("Export GLB", exportModel, busy)}
                </div>
                <p class="hint">
                  Projects autosave on this device. Export a project file to
                  keep editable paint layers and make a backup.
                </p>
              </>
            )}
          </aside>
        )}
      </section>
      <nav class="toolnav" aria-label="Editor panels">
        {(["tools", "objects", "layers", "settings"] as Panel[]).map((p) => (
          <button
            key={p}
            class={panel === p ? "active" : ""}
            onClick={() => setPanel(panel === p ? null : p)}
          >
            {p === "tools"
              ? "Tools"
              : p === "settings"
                ? "Access"
                : p[0].toUpperCase() + p.slice(1)}
          </button>
        ))}
      </nav>
      <nav class="modes" aria-label="Editing modes">
        {(["draw", "view", "shape", "inside"] as Mode[]).map((m) => (
          <button
            key={m}
            aria-pressed={mode === m}
            class={mode === m ? "active" : ""}
            onClick={() => {
              setMode(m);
              setPanel("tools");
            }}
          >
            {m === "draw"
              ? "Draw"
              : m === "view"
                ? "View"
                : m === "shape"
                  ? "Shape"
                  : "Inside"}
          </button>
        ))}
      </nav>
      {!ready && (
        <div class="loading" role="status">
          Opening your workspace…
        </div>
      )}
      <footer role="status">{busy ? "Working…" : status}</footer>
      <input
        ref={file}
        type="file"
        accept=".loli3d,.glb,.obj"
        hidden
        onChange={(e) => {
          const f = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (f) void openFile(f);
        }}
      />
    </main>
  );
}
function Range({
  title,
  min,
  max,
  step,
  value,
  change,
}: {
  title: string;
  min: number;
  max: number;
  step: number;
  value: number;
  change: (v: number) => void;
}) {
  return (
    <div class="range">
      <label>
        {title}
        <output>{value.toFixed(step < 1 ? 2 : 0)}</output>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onInput={(e) => change(e.currentTarget.valueAsNumber)}
        />
      </label>
      <button
        aria-label={"Decrease " + title}
        onClick={() => change(Math.max(min, Number((value - step).toFixed(3))))}
      >
        −
      </button>
      <button
        aria-label={"Increase " + title}
        onClick={() => change(Math.min(max, Number((value + step).toFixed(3))))}
      >
        ＋
      </button>
    </div>
  );
}
