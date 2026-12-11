import { digest } from "./revisions";
import { validate, type Project } from "./document";
interface Bridge {
  postMessage(message: string): void;
  onmessage: ((event: MessageEvent<string>) => void) | null;
}
declare global {
  interface Window {
    AndroidProjects?: Bridge;
  }
}
export const nativeRequired = () =>
  location.hostname === "appassets.androidplatform.net";
type Reply = {
  status: string;
  message?: string;
  id?: string;
  ids?: string[];
  versions?: { number: number; created: number; valid: boolean }[];
  size?: number;
  sha256?: string;
  data?: string;
  recovered?: boolean;
  empty?: boolean;
};
let chain = Promise.resolve();
function exclusive<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.catch(() => {}).then(fn);
  chain = run.then(
    () => {},
    () => {},
  );
  return run;
}
async function call(msg: object): Promise<Reply> {
  const bridge = window.AndroidProjects;
  if (!bridge)
    throw Error("Update Android System WebView to safely save artwork.");
  const request = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      bridge.onmessage = null;
      reject(
        Error("Artwork storage timed out. Your previous save is protected."),
      );
    }, 45000);
    bridge.onmessage = (e) => {
      try {
        const r = JSON.parse(e.data) as Reply & { request?: string };
        if (r.request !== request) return;
        clearTimeout(timer);
        bridge.onmessage = null;
        if (r.status !== "ok")
          throw Error(r.message || "Artwork storage unavailable.");
        resolve(r);
      } catch (err) {
        clearTimeout(timer);
        bridge.onmessage = null;
        reject(err);
      }
    };
    try {
      bridge.postMessage(JSON.stringify({ ...msg, request }));
    } catch (e) {
      clearTimeout(timer);
      bridge.onmessage = null;
      reject(e);
    }
  });
}
function encode(bytes: Uint8Array) {
  let out = "";
  for (const b of bytes) out += String.fromCharCode(b);
  return btoa(out);
}
export function nativeSave(
  id: string,
  json: string,
  sha256: string,
  kind: "project" | "draft" = "project",
  activate = true,
) {
  return exclusive(async () => {
    const bytes = new TextEncoder().encode(json);
    if (bytes.length > 40 * 1024 * 1024)
      throw Error("Project exceeds storage limit.");
    try {
      await call({
        action: "start",
        id,
        size: bytes.length,
        sha256,
        kind,
        activate,
      });
      for (let i = 0; i < bytes.length; i += 65536)
        await call({
          action: "chunk",
          data: encode(bytes.subarray(i, i + 65536)),
        });
      await call({ action: "finish" });
    } catch (e) {
      try {
        await call({ action: "cancel" });
      } catch {}
      throw e;
    }
  });
}
function nativeReadPayload(id?: string, number?: number, draft = false) {
  return exclusive(
    async (): Promise<{
      id: string;
      value: unknown;
      recovered: boolean;
    } | null> => {
      const r = await call({
        action: draft ? "readDraft" : "read",
        id: id ?? "",
        number,
      });
      if (r.empty) return null;
      if (
        !r.id ||
        !r.sha256 ||
        !Number.isInteger(r.size) ||
        r.size! < 0 ||
        r.size! > 40 * 1024 * 1024
      )
        throw Error("Invalid recovery response.");
      const bytes = new Uint8Array(r.size!);
      try {
        for (let i = 0; i < bytes.length;) {
          const chunk = await call({ action: "next" });
          const data = atob(chunk.data ?? "");
          if (
            !data.length ||
            data.length > 65536 ||
            i + data.length > bytes.length
          )
            throw Error("Incomplete recovery data.");
          for (let j = 0; j < data.length; j++)
            bytes[i + j] = data.charCodeAt(j);
          i += data.length;
        }
        if ((await digest(bytes)) !== r.sha256)
          throw Error("Artwork checksum mismatch.");
        return {
          id: r.id,
          value: JSON.parse(new TextDecoder().decode(bytes)),
          recovered: !!r.recovered,
        };
      } finally {
        await call({ action: "cancel" }).catch(() => {});
      }
    },
  );
}
export function nativeIds() {
  return exclusive(async () => (await call({ action: "list" })).ids ?? []);
}

export function nativeVersions(id: string) {
  return exclusive(
    async () => (await call({ action: "versions", id })).versions ?? [],
  );
}

export async function nativeRead(id?: string, number?: number) {
  const r = await nativeReadPayload(id, number);
  return r
    ? { id: r.id, project: validate(r.value), recovered: r.recovered }
    : null;
}
export async function nativeReadDraft(id: string) {
  return (await nativeReadPayload(id, undefined, true))?.value ?? null;
}
export function nativeClearDraft(id: string) {
  return exclusive(async () => {
    await call({ action: "clearDraft", id });
  });
}
