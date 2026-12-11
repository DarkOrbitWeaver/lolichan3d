import { digest } from "./revisions";
interface NativeFiles {
  postMessage(message: string): void;
  onmessage: ((event: MessageEvent<string>) => void) | null;
}
declare global {
  interface Window {
    AndroidFiles?: NativeFiles;
  }
}
let exporting = false;
async function nativeExport(bridge: NativeFiles, blob: Blob, name: string) {
  if (exporting) throw Error("An export is already active.");
  exporting = true;
  async function send(message: object, timeout = 15000) {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        bridge.onmessage = null;
        reject(Error("Android file request timed out."));
      }, timeout);
      bridge.onmessage = (e) => {
        clearTimeout(timer);
        bridge.onmessage = null;
        try {
          const result = JSON.parse(e.data);
          if (result.status === "ok") resolve();
          else reject(Error(result.message || "Export failed."));
        } catch (err) {
          reject(err);
        }
      };
      try {
        bridge.postMessage(JSON.stringify(message));
      } catch (e) {
        clearTimeout(timer);
        bridge.onmessage = null;
        reject(e);
      }
    });
  }
  try {
    const sha256 = await digest(new Uint8Array(await blob.arrayBuffer()));
    await send({
      action: "start",
      name,
      mime: blob.type,
      size: blob.size,
      sha256,
    });
    for (let offset = 0; offset < blob.size; offset += 65536) {
      const bytes = new Uint8Array(
        await blob.slice(offset, offset + 65536).arrayBuffer(),
      );
      let binary = "";
      for (let i = 0; i < bytes.length; i++)
        binary += String.fromCharCode(bytes[i]);
      await send({ action: "chunk", data: btoa(binary) });
    }
    await send({ action: "finish" }, 600000);
  } catch (e) {
    try {
      await send({ action: "cancel" }, 2000);
    } catch {
      /* renderer may have been destroyed */
    }
    throw e;
  } finally {
    exporting = false;
    bridge.onmessage = null;
  }
}
export async function download(blob: Blob, name: string) {
  if (window.AndroidFiles) {
    await nativeExport(window.AndroidFiles, blob, name);
    return;
  }
  if (location.hostname === "appassets.androidplatform.net")
    throw Error("Update Android System WebView to export files.");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
