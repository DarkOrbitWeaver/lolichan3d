import { useEffect, useState } from "preact/hooks";
import type { WorkspaceInfo, VersionInfo } from "../core/library";
import { Icon } from "./Icon";
import {
  About,
  SupportIntro,
  supportIntroDismissed,
  dismissSupportIntro,
} from "./About";
import { IconButton, Action } from "./Controls";
type Screen =
  "gallery" | "new" | "import" | "actions" | "export" | "versions" | "about";
interface Props {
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
  importImage: () => void;
  duplicate: () => void;
  versions: () => Promise<VersionInfo[]>;
  restoreVersion: (number: number) => void;
  registerBack: (handler: (() => boolean) | null) => void;
  busy: boolean;
}
export function ProjectLibrary(p: Props) {
  const [screen, setScreen] = useState<Screen>("gallery");
  const [query, setQuery] = useState(""),
    [search, setSearch] = useState(false);
  const [versions, setVersions] = useState<VersionInfo[]>([]),
    [versionError, setVersionError] = useState(false);
  const [versionLoading, setVersionLoading] = useState(false);
  const [draft, setDraft] = useState(p.name);
  const [introDismissed, setIntroDismissed] = useState(supportIntroDismissed);
  function dismissIntro() {
    dismissSupportIntro();
    setIntroDismissed(true);
  }
  function openAbout() {
    dismissIntro();
    setScreen("about");
  }
  const previous = () =>
    screen === "export" || screen === "versions" ? "actions" : "gallery";
  useEffect(() => {
    p.registerBack(() => {
      if (screen !== "gallery") {
        setScreen(previous());
        return true;
      }
      return false;
    });
    return () => p.registerBack(null);
  }, [screen]);
  useEffect(() => setDraft(p.name), [p.name]);
  async function showVersions() {
    setScreen("versions");
    setVersionError(false);
    setVersionLoading(true);
    try {
      setVersions(await p.versions());
    } catch {
      setVersionError(true);
    } finally {
      setVersionLoading(false);
    }
  }
  const items = p.items.filter((item) =>
    item.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  );
  return (
    <div class="library-backdrop">
      <section
        class="library gallery-v3"
        role="dialog"
        aria-modal="true"
        aria-label="Project library"
      >
        <header class="library-header">
          {screen === "gallery" ? (
            <div class="wordmark">
              <span class="brand-mark">
                <img
                  src="./brand/app-icon.webp"
                  alt=""
                  width="38"
                  height="38"
                />
              </span>
              <h1>Lolichan3D</h1>
            </div>
          ) : (
            <div class="gallery-heading">
              <IconButton
                icon="back"
                label="Back to projects"
                onClick={() => setScreen(previous())}
              />
              <h1>
                {
                  {
                    new: "New project",
                    import: "Import",
                    actions: "Project details",
                    export: "Export artwork",
                    versions: "Version history",
                    about: "About",
                  }[screen]
                }
              </h1>
            </div>
          )}
          <div class="gallery-header-actions">
            {screen === "gallery" && (
              <IconButton
                icon="info"
                label="About Lolichan3D"
                onClick={openAbout}
              />
            )}
            <IconButton icon="close" label="Back to editor" onClick={p.close} />
          </div>
        </header>
        <div class="library-body">
          {screen === "gallery" && (
            <>
              <div class="gallery-create">
                <Action
                  icon="plus"
                  onClick={() => setScreen("new")}
                  primary
                  disabled={p.busy}
                >
                  New project
                </Action>
                <Action
                  icon="import"
                  onClick={() => setScreen("import")}
                  disabled={p.busy}
                >
                  Import
                </Action>
              </div>
              <div class="gallery-section">
                <h2>Your artwork</h2>
                <button
                  class="gallery-search-button"
                  onClick={() => setSearch((v) => !v)}
                  aria-label="Search projects"
                  aria-pressed={search}
                >
                  Search
                </button>
              </div>
              {search && (
                <input
                  class="gallery-search"
                  aria-label="Search projects by name"
                  placeholder="Find artwork"
                  value={query}
                  onInput={(e) => setQuery(e.currentTarget.value)}
                />
              )}
              <div class="art-gallery">
                {items.map((item) => (
                  <article
                    key={item.id}
                    class={
                      "gallery-card " + (item.id === p.active ? "current" : "")
                    }
                  >
                    <button
                      class="project-card"
                      disabled={p.busy}
                      onClick={() => p.open(item.id)}
                    >
                      <div
                        class={
                          "project-thumb " +
                          (item.sketch ? "paper-thumb" : "model-thumb")
                        }
                      >
                        {item.thumbnail ? (
                          <img
                            class="project-preview"
                            src={item.thumbnail}
                            alt=""
                          />
                        ) : (
                          <Icon
                            name={item.sketch ? "sketch" : "sphere"}
                            size={34}
                          />
                        )}
                      </div>
                      <div class="gallery-card-meta">
                        <strong>
                          {(item.id === p.active ? p.name : item.name) ||
                            "Untitled"}
                        </strong>
                        <small>
                          {item.sketch ? "Sketch" : "3D model"} ·{" "}
                          {new Date(item.updated).toLocaleDateString()}
                        </small>
                      </div>
                    </button>
                    {item.id === p.active && (
                      <button
                        class="card-menu"
                        aria-label="Current project actions"
                        title="Project actions"
                        onClick={() => setScreen("actions")}
                      >
                        <svg
                          width="20"
                          height="20"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <circle cx="5" cy="12" r="1.7" />
                          <circle cx="12" cy="12" r="1.7" />
                          <circle cx="19" cy="12" r="1.7" />
                        </svg>
                      </button>
                    )}
                  </article>
                ))}
              </div>
              {!items.length && (
                <p class="gallery-empty">
                  {query
                    ? "No projects match your search."
                    : "Start a new sketch or import existing artwork."}
                </p>
              )}
              {p.items.some((item) => item.id === p.active) && (
                <Action
                  icon="export"
                  onClick={() => setScreen("export")}
                  disabled={p.busy}
                >
                  Export current artwork
                </Action>
              )}
              {!introDismissed && (
                <SupportIntro dismiss={dismissIntro} about={openAbout} />
              )}
            </>
          )}
          {screen === "about" && <About />}
          {screen === "new" && (
            <div class="templates">
              <button
                class="template sketch-template"
                disabled={p.busy}
                onClick={() => p.create("sketch")}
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
                disabled={p.busy}
                onClick={() => p.create("object")}
              >
                <div class="template-art">
                  <div class="sample-sphere" />
                </div>
                <strong>3D object</strong>
                <small>Paint and shape models</small>
                <Icon name="plus" />
              </button>
            </div>
          )}
          {screen === "import" && (
            <div class="gallery-options">
              <Action icon="image" onClick={p.importImage} disabled={p.busy}>
                Import illustration
              </Action>
              <p>Place a PNG or JPEG as a spatial drawing plane.</p>
              <Action icon="folder" onClick={p.restore} disabled={p.busy}>
                Open a backup
              </Action>
              <p>Open an editable .loli3d project as a separate artwork.</p>
              <Action icon="import" onClick={p.importModel} disabled={p.busy}>
                Import 3D model
              </Action>
              <p>Add a GLB or OBJ to the current scene.</p>
            </div>
          )}
          {screen === "actions" && (
            <div class="gallery-options">
              <label class="name-field">
                Project name
                <input
                  value={draft}
                  onInput={(e) => setDraft(e.currentTarget.value)}
                  onChange={() => {
                    if (draft.trim() !== p.name)
                      p.rename(draft.trim() || "Untitled");
                  }}
                />
              </label>
              <div class="save-note">
                <Icon name={p.saved ? "check" : "warning"} size={16} />
                {p.saved
                  ? "Saved on this device"
                  : "Save pending or unavailable"}
              </div>
              <Action icon="export" onClick={() => setScreen("export")} primary>
                Export artwork
              </Action>
              <Action icon="copy" onClick={p.duplicate} disabled={p.busy}>
                Duplicate project
              </Action>
              <Action
                icon="file"
                onClick={() => void showVersions()}
                disabled={p.busy}
              >
                Version history
              </Action>
            </div>
          )}
          {screen === "export" && (
            <div class="gallery-options">
              <Action icon="file" onClick={p.backup} disabled={p.busy} primary>
                Export editable backup
              </Action>
              <p>
                Keep layers, strokes and objects for future editing. (.loli3d)
              </p>
              <Action icon="image" onClick={p.exportImage} disabled={p.busy}>
                Save an image
              </Action>
              <p>Save the current view as a picture. (.png)</p>
              <Action icon="box" onClick={p.exportModel} disabled={p.busy}>
                Export 3D model
              </Action>
              <p>
                Export the visible 3D scene, not its editable layers. (.glb)
              </p>
            </div>
          )}
          {screen === "versions" && (
            <div class="gallery-options">
              <p>
                Open an earlier verified save as a separate project. The current
                artwork remains unchanged.
              </p>
              {versionLoading ? (
                <p>Checking saved revisions…</p>
              ) : versionError ? (
                <p role="alert">
                  Could not read the saved versions. Existing files are
                  retained.
                </p>
              ) : versions.length === 0 ? (
                <p>No saved versions yet.</p>
              ) : (
                versions.map((v, i) => (
                  <div class="version-row" key={v.number}>
                    <Icon name={v.valid ? "check" : "warning"} />
                    <div>
                      <strong>
                        {i === 0
                          ? "Latest saved version"
                          : "Earlier save " + v.number}
                      </strong>
                      <small>
                        {new Date(v.created).toLocaleString()} ·{" "}
                        {v.valid ? "Verified" : "Damaged"}
                      </small>
                    </div>
                    <button
                      disabled={!v.valid || p.busy}
                      onClick={() => p.restoreVersion(v.number)}
                    >
                      Open copy
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
