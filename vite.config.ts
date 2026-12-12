import { defineConfig, type Plugin } from "vite";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
function offline(): Plugin {
  return {
    name: "offline-bundle",
    apply: "build",
    enforce: "post",
    generateBundle(_options, bundle) {
      const files = [
        "./",
        "./index.html",
        "./manifest.webmanifest",
        "./brand/launch.css",
        "./brand/app-icon.webp",
        "./brand/publisher.webp",
        "./brand/developer-avatar.webp",
        "./brand/icon-192.png",
        "./brand/icon-512.png",
        ...Object.keys(bundle)
          .filter((f) => f !== "index.html")
          .map((f) => "./" + f),
      ];
      const version = createHash("sha256")
        .update(files.join("|"))
        .update(
          files
            .filter(
              (f) => f.startsWith("./brand/") || f === "./manifest.webmanifest",
            )
            .map((f) =>
              createHash("sha256")
                .update(readFileSync("public/" + f.slice(2)))
                .digest("hex"),
            )
            .join("|"),
        )
        .digest("hex")
        .slice(0, 12);
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: `const CACHE='lolichan3d-${version}';const FILES=${JSON.stringify(files)};
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('lolichan3d-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const request=event.request;if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;event.respondWith(caches.open(CACHE).then(async cache=>{const match=await cache.match(request,{ignoreVary:true});if(match)return match;try{return await fetch(request)}catch(error){if(request.mode==='navigate'){const entry=await cache.match('./index.html',{ignoreVary:true});if(entry)return entry}throw error}}));});`,
      });
    },
  };
}
export default defineConfig({
  base: "./",
  plugins: [offline()],
  build: { target: "es2022" },
});
