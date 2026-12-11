import { id, validate, type Project } from "./document";
export interface WorkspaceInfo {
  id: string;
  name: string;
  updated: number;
  objects: number;
  sketch: boolean;
  thumbnail?: string;
}
export interface Workspace {
  id: string;
  project: Project;
}
const DB = "lolichan3d";
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 2);
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains("projects"))
        r.result.createObjectStore("projects");
      if (!r.result.objectStoreNames.contains("library"))
        r.result.createObjectStore("library", { keyPath: "id" });
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.onblocked = () =>
      reject(Error("Close other editor tabs to upgrade local storage."));
  });
}
function result<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
function completed(t: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    t.oncomplete = () => resolve();
    t.onabort = () => reject(t.error ?? Error("Storage transaction cancelled"));
    t.onerror = () => reject(t.error);
  });
}
let queue = Promise.resolve();
export function saveWorkspace(workspace: Workspace): Promise<void> {
  const run = queue
    .catch(() => {})
    .then(async () => {
      const db = await open();
      try {
        const t = db.transaction(["projects", "library"], "readwrite");
        const done = completed(t);
        const p = t.objectStore("projects");
        p.put(workspace.project, workspace.id);
        p.put(workspace.id, "active-id");
        const store = t.objectStore("library");
        const previous = (await result(store.get(workspace.id))) as
          WorkspaceInfo | undefined;
        store.put({
          thumbnail: previous?.thumbnail,
          id: workspace.id,
          name: workspace.project.name,
          updated: Date.now(),
          objects: workspace.project.objects.length,
          sketch: workspace.project.objects.some((o) => o.shape === "sketch"),
        } satisfies WorkspaceInfo);
        await done;
      } finally {
        db.close();
      }
    });
  queue = run;
  return run;
}
export async function restoreWorkspace(): Promise<Workspace | null> {
  await queue.catch(() => {});
  const db = await open();
  let legacy: Project | null = null;
  try {
    const t = db.transaction("projects");
    const p = t.objectStore("projects");
    const active = await result(p.get("active-id"));
    if (typeof active === "string") {
      const doc = await result(p.get(active));
      if (doc) return { id: active, project: validate(doc) };
    }
    const old = await result(p.get("active"));
    if (old) legacy = validate(old);
  } finally {
    db.close();
  }
  if (!legacy) return null;
  const workspace = { id: id(), project: legacy };
  await saveWorkspace(workspace);
  return workspace;
}
export async function listWorkspaces(): Promise<WorkspaceInfo[]> {
  await queue.catch(() => {});
  const db = await open();
  try {
    const rows = (await result(
      db.transaction("library").objectStore("library").getAll(),
    )) as WorkspaceInfo[];
    return rows.sort((a, b) => b.updated - a.updated);
  } finally {
    db.close();
  }
}
export async function readWorkspace(key: string): Promise<Workspace> {
  await queue.catch(() => {});
  const db = await open();
  try {
    const value = await result(
      db.transaction("projects").objectStore("projects").get(key),
    );
    if (!value) throw Error("Project not found.");
    return { id: key, project: validate(value) };
  } finally {
    db.close();
  }
}

export function saveThumbnail(key: string, thumbnail: string): Promise<void> {
  const run = queue
    .catch(() => {})
    .then(async () => {
      const db = await open();
      try {
        const t = db.transaction("library", "readwrite"),
          done = completed(t),
          store = t.objectStore("library");
        const item = (await result(store.get(key))) as
          WorkspaceInfo | undefined;
        if (item) store.put({ ...item, thumbnail });
        await done;
      } finally {
        db.close();
      }
    });
  queue = run;
  return run;
}
