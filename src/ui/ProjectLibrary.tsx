import type { WorkspaceInfo } from "../core/library";
import { Icon } from "./Icon";
import { IconButton, Action } from "./Controls";
export function ProjectLibrary({
  items,
  active,
  name,
  saved,
  close,
  create,
  open,
  rename,
  backup,
  restore,
  exportModel,
  exportImage,
  importModel,
  busy,
}: {
  items: WorkspaceInfo[];
  active: string;
  name: string;
  saved: boolean;
  close: () => void;
  create: (kind: "sketch" | "object") => void;
  open: (id: string) => void;
  rename: (name: string) => void;
  backup: () => void;
  restore: () => void;
  exportModel: () => void;
  exportImage: () => void;
  importModel: () => void;
  busy: boolean;
}) {
  return (
    <div class="library-backdrop">
      <section
        class="library"
        role="dialog"
        aria-modal="true"
        aria-label="Project library"
      >
        <header class="library-header">
          <div class="wordmark">
            <span class="brand-mark">
              <Icon name="box" size={25} />
            </span>
            <div>
              <h1>Lolichan3D</h1>
              <p>Your creative space</p>
            </div>
          </div>
          <IconButton icon="close" label="Back to editor" onClick={close} />
        </header>
        <div class="library-body">
          <div class="section-kicker">CREATE</div>
          <div class="templates">
            <button
              class="template sketch-template"
              disabled={busy}
              onClick={() => create("sketch")}
            >
              <div class="template-art">
                <svg viewBox="0 0 150 70" fill="none">
                  <path
                    d="M12 52 42 17l35 35 26-23 33 23M18 58h114"
                    stroke="#526372"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                  />
                  <circle
                    cx="108"
                    cy="16"
                    r="7"
                    stroke="#bd865f"
                    strokeWidth="1.6"
                  />
                  <path
                    d="M25 50q8-11 15-6m38 11 12-10"
                    stroke="#819b8d"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <strong>Blank sketch</strong>
              <small>Draw freely in space</small>
              <Icon name="plus" />
            </button>
            <button
              class="template object-template"
              disabled={busy}
              onClick={() => create("object")}
            >
              <div class="template-art">
                <div class="sample-sphere" />
              </div>
              <strong>3D object</strong>
              <small>Paint and shape models</small>
              <Icon name="plus" />
            </button>
          </div>
          <div class="section-kicker library-section">
            YOUR PROJECTS <span>{items.length}</span>
          </div>
          <div class="project-list">
            {items.map((p) => (
              <button
                key={p.id}
                class={"project-card " + (p.id === active ? "current" : "")}
                disabled={busy}
                onClick={() => open(p.id)}
              >
                <div
                  class={
                    "project-thumb " +
                    (p.sketch ? "paper-thumb" : "model-thumb")
                  }
                >
                  {p.thumbnail ? (
                    <img class="project-preview" src={p.thumbnail} alt="" />
                  ) : (
                    <Icon name={p.sketch ? "sketch" : "sphere"} size={27} />
                  )}
                </div>
                <div>
                  <strong>{p.name || "Untitled"}</strong>
                  <small>
                    {p.objects} {p.objects === 1 ? "object" : "objects"} ·{" "}
                    {new Date(p.updated).toLocaleDateString()}
                  </small>
                </div>
                {p.id === active ? (
                  <span class="current-label">Open</span>
                ) : (
                  <Icon name="chevron" />
                )}
              </button>
            ))}
          </div>
          {!items.length && (
            <p class="muted">
              Your local projects will appear here as you create them.
            </p>
          )}
          <div class="section-kicker library-section">CURRENT PROJECT</div>
          <label class="name-field">
            Project name
            <input
              value={name}
              onChange={(e) => rename(e.currentTarget.value)}
            />
          </label>
          <div class="save-note">
            <Icon name={saved ? "check" : "warning"} size={16} />
            {saved
              ? "Automatically saved on this device"
              : "Local save pending or unavailable"}
          </div>
          <div class="action-grid">
            <Action icon="file" onClick={backup} disabled={busy} primary>
              Export editable backup
            </Action>
            <Action icon="folder" onClick={restore} disabled={busy}>
              Open a backup
            </Action>
            <Action icon="import" onClick={importModel} disabled={busy}>
              Import 3D model
            </Action>
            <Action icon="export" onClick={exportModel} disabled={busy}>
              Export 3D model
            </Action>
            <Action icon="image" onClick={exportImage} disabled={busy}>
              Save an image
            </Action>
          </div>
          <p class="library-note">
            Projects are stored on this device automatically. Export an editable
            backup (.loli3d) to move your artwork to another device or keep a
            separate copy. A GLB contains the visible 3D scene, not your
            editable layers.
          </p>
        </div>
      </section>
    </div>
  );
}
