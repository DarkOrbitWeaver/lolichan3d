import { id, validate, type Project } from "./document";
import {
  digest,
  decodeRevision,
  newestValid,
  type Revision,
} from "./revisions";
import { makeDraft, applyDraft, type StrokeDraft } from "./draft";
import type { Dab } from "./document";
import {
  nativeRequired,
  nativeSave,
  nativeRead,
  nativeIds,
  nativeVersions,
  nativeReadDraft,
  nativeClearDraft,
} from "./native-store";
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
  recovered?: boolean;
  legacy?: boolean;
  migrationWarning?: boolean;
}
const DB = "lolichan3d",
  KEEP = 3;
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 4);
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains("projects"))
        r.result.createObjectStore("projects");
      if (!r.result.objectStoreNames.contains("library"))
        r.result.createObjectStore("library", { keyPath: "id" });
      if (!r.result.objectStoreNames.contains("drafts"))
        r.result.createObjectStore("drafts");
      if (!r.result.objectStoreNames.contains("revisions"))
        r.result.createObjectStore("revisions", { keyPath: ["id", "number"] });
    };
    r.onsuccess = () => {
      r.result.onversionchange = () => r.result.close();
      resolve(r.result);
    };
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
function write(db: IDBDatabase, stores: string[]) {
  try {
    return db.transaction(stores, "readwrite", { durability: "strict" });
  } catch {
    return db.transaction(stores, "readwrite");
  }
}
const range = (key: string) =>
  IDBKeyRange.bound([key, 0], [key, Number.MAX_SAFE_INTEGER]);
let queue = Promise.resolve();
function enqueue(fn: () => Promise<void>) {
  const run = queue.catch(() => {}).then(fn);
  queue = run;
  return run;
}
function metadata(w: Workspace, previous?: WorkspaceInfo): WorkspaceInfo {
  return {
    id: w.id,
    name: w.project.name,
    updated: Date.now(),
    objects: w.project.objects.length,
    sketch: w.project.objects.some((o) => o.shape === "sketch"),
    thumbnail: previous?.thumbnail,
  };
}
async function cache(w: Workspace, json: string, sha256: string) {
  const db = await open();
  try {
    const t = write(db, ["projects", "library", "revisions", "drafts"]),
      done = completed(t);
    void done.catch(() => {});
    try {
      const p = t.objectStore("projects"),
        rev = t.objectStore("revisions"),
        lib = t.objectStore("library");
      const keys = (await result(rev.getAllKeys(range(w.id)))) as [
        string,
        number,
      ][];
      const previous = (await result(lib.get(w.id))) as
        WorkspaceInfo | undefined;
      const latest = keys.at(-1)?.[1] ?? 0;
      const prior = latest
        ? ((await result(rev.get([w.id, latest]))) as Revision)
        : undefined;
      if (prior?.sha256 !== sha256 || prior.json !== json) {
        rev.put({
          id: w.id,
          number: latest + 1,
          created: Date.now(),
          json,
          sha256,
        } satisfies Revision);
        for (const key of keys.slice(0, Math.max(0, keys.length - KEEP + 1)))
          rev.delete(key);
      }
      t.objectStore("drafts").delete(w.id);
      p.put(w.project, w.id);
      p.put(w.id, "active-id");
      lib.put(metadata(w, previous));
      await done;
    } catch (e) {
      try {
        t.abort();
      } catch {}
      await done.catch(() => {});
      throw e;
    }
  } finally {
    db.close();
  }
}
export function saveWorkspace(w: Workspace) {
  return enqueue(async () => {
    const json = JSON.stringify(validate(w.project));
    if (new TextEncoder().encode(json).length > 40 * 1024 * 1024)
      throw Error("Project exceeds storage limit.");
    const sha256 = await digest(json);
    if (nativeRequired()) {
      await nativeSave(w.id, json, sha256);
      try {
        await cache(w, json, sha256);
      } catch {
        /* Native store is authoritative; cache is disposable. */
      }
    } else await cache(w, json, sha256);
  });
}
async function webRead(key: string): Promise<Workspace> {
  const db = await open();
  try {
    const t = db.transaction(["projects", "revisions"]);
    const records = (await result(
      t.objectStore("revisions").getAll(range(key)),
    )) as Revision[];
    const legacy = await result(t.objectStore("projects").get(key));
    if (records.length) {
      const latest = await newestValid(records);
      return { id: key, project: latest.project, recovered: latest.recovered };
    }
    if (!legacy) throw Error("Project not found.");
    return { id: key, project: validate(legacy), legacy: true };
  } finally {
    db.close();
  }
}
async function migrateNativeLibrary(w: Workspace): Promise<Workspace> {
  if (!nativeRequired()) return w;
  try {
    const ids = new Set(await nativeIds());
    const db = await open();
    let rows: WorkspaceInfo[];
    try {
      rows = (await result(
        db.transaction("library").objectStore("library").getAll(),
      )) as WorkspaceInfo[];
    } finally {
      db.close();
    }
    for (const row of rows) {
      if (ids.has(row.id)) continue;
      try {
        const old = await webRead(row.id),
          json = JSON.stringify(old.project);
        await nativeSave(row.id, json, await digest(json), "project", false);
      } catch {
        w.migrationWarning = true;
      }
    }
  } catch {
    w.migrationWarning = true;
  }
  return w;
}
export async function restoreWorkspace(): Promise<Workspace | null> {
  await queue.catch(() => {});
  if (nativeRequired()) {
    const saved = await nativeRead();
    if (saved) return migrateNativeLibrary(saved);
  }
  const db = await open();
  let active: unknown, legacy: unknown;
  try {
    const t = db.transaction("projects"),
      p = t.objectStore("projects");
    active = await result(p.get("active-id"));
    legacy = await result(p.get("active"));
  } finally {
    db.close();
  }
  if (typeof active === "string") {
    const w = await webRead(active);
    if (nativeRequired() || w.legacy) await saveWorkspace(w);
    return migrateNativeLibrary(w);
  }
  if (!legacy) return null;
  const w = { id: id(), project: validate(legacy) };
  await saveWorkspace(w);
  return migrateNativeLibrary(w);
}
export async function listWorkspaces(): Promise<WorkspaceInfo[]> {
  await queue.catch(() => {});
  let rows: WorkspaceInfo[] = [];
  try {
    const db = await open();
    try {
      rows = (await result(
        db.transaction("library").objectStore("library").getAll(),
      )) as WorkspaceInfo[];
    } finally {
      db.close();
    }
  } catch (e) {
    if (!nativeRequired()) throw e;
  }
  if (nativeRequired()) {
    for (const key of await nativeIds()) {
      if (rows.some((r) => r.id === key)) continue;
      const w = await nativeRead(key);
      if (w) rows.push(metadata(w));
    }
  }
  return rows.sort((a, b) => b.updated - a.updated);
}
export async function readWorkspace(key: string): Promise<Workspace> {
  await queue.catch(() => {});
  if (nativeRequired()) {
    const w = await nativeRead(key);
    if (w) return w;
  }
  return webRead(key);
}
export function saveThumbnail(key: string, thumbnail: string) {
  return enqueue(async () => {
    const db = await open();
    try {
      const t = write(db, ["library"]),
        done = completed(t),
        store = t.objectStore("library");
      const item = (await result(store.get(key))) as WorkspaceInfo | undefined;
      if (item) store.put({ ...item, thumbnail });
      await done;
    } finally {
      db.close();
    }
  });
}

export interface VersionInfo {
  number: number;
  created: number;
  valid: boolean;
}
export async function listVersions(key: string): Promise<VersionInfo[]> {
  await queue.catch(() => {});
  if (nativeRequired()) {
    const records = await nativeVersions(key);
    if (records.length) return records;
  }
  const db = await open();
  try {
    const records = (await result(
      db.transaction("revisions").objectStore("revisions").getAll(range(key)),
    )) as Revision[];
    return Promise.all(
      records.reverse().map(async (r) => {
        let valid = true;
        try {
          await decodeRevision(r);
        } catch {
          valid = false;
        }
        return { number: r.number, created: r.created, valid };
      }),
    );
  } finally {
    db.close();
  }
}
export async function readVersion(
  key: string,
  number: number,
): Promise<Project> {
  await queue.catch(() => {});
  if (nativeRequired()) {
    const w = await nativeRead(key, number);
    if (!w) throw Error("Revision not available.");
    return w.project;
  }
  const db = await open();
  try {
    const r = (await result(
      db.transaction("revisions").objectStore("revisions").get([key, number]),
    )) as Revision | undefined;
    if (!r) throw Error("Revision not available.");
    return await decodeRevision(r);
  } finally {
    db.close();
  }
}

export function journalStroke(
  w: Workspace,
  object: string,
  layer: string,
  dabs: Dab[],
) {
  return enqueue(async () => {
    const draft = await makeDraft(w.project, object, layer, dabs),
      json = JSON.stringify(draft);
    if (nativeRequired()) {
      await nativeSave(w.id, json, await digest(json), "draft");
      return;
    }
    const db = await open();
    try {
      const t = write(db, ["drafts"]),
        done = completed(t);
      t.objectStore("drafts").put(draft, w.id);
      await done;
    } finally {
      db.close();
    }
  });
}
export function clearStrokeDraft(id: string) {
  return enqueue(async () => {
    if (nativeRequired()) {
      await nativeClearDraft(id);
      return;
    }
    const db = await open();
    try {
      const t = write(db, ["drafts"]),
        done = completed(t);
      t.objectStore("drafts").delete(id);
      await done;
    } finally {
      db.close();
    }
  });
}
export async function recoverStrokeDraft(
  w: Workspace,
): Promise<Project | null> {
  await queue.catch(() => {});
  let value: unknown;
  if (nativeRequired()) value = await nativeReadDraft(w.id);
  else {
    const db = await open();
    try {
      value = await result(
        db.transaction("drafts").objectStore("drafts").get(w.id),
      );
    } finally {
      db.close();
    }
  }
  return applyDraft(w.project, value as StrokeDraft);
}
