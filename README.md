# Lolichan3D

A mobile-first, offline creative 3D editor for finger drawing, surface painting, spatial drawing and shape editing. One shared TypeScript/Preact/Three.js codebase, with an Android System WebView shell. No backend, account or paid service is required.

## Try it locally

On the original RAMCA sandbox, double-click **Start.cmd**. The project-local Node toolchain is supported. Elsewhere install Node.js 22.12+ and run:

```sh
npm ci
npm run dev
npm test
npm run build
npm run test:e2e
```

The production website is in `dist/`. Serve it over HTTPS (or localhost); the service worker caches the built assets after the first visit. Use `npm run preview` to test the production build locally.

## Implemented foundation

- Touch-first Draw, View, Shape and Inside modes; no mandatory multitouch.
- Sphere, cube, cylinder, cone, torus, drawing plane and a genuinely hollow bowl.
- Surface painting/erasing, colors, size, opacity, stabilization and per-object paint layers with visibility, locks, opacity, reordering and deletion.
- Object selection, creation, duplication, deletion, visibility, color and numeric transformations; camera orbit, pan, zoom and focus.
- Cutaway rendering and clipping-aware surface picking.
- Self-contained GLB and OBJ geometry import; GLB export; versioned editable `.loli3d` JSON project export/import and IndexedDB recovery.
- Bounded undo/redo, on-demand rendering, lazy import/export modules and cached paint layers.
- Offline PWA assets and an Android WebView project with SAF import/export and no Internet permission.

## Android build

Requires JDK 17, Android SDK platform 35, build-tools 35.0.0 (AGP may additionally request 34.0.0), Gradle 8.9, and the web build. Run `BuildAndroid.cmd` on Windows or `gradle -p android :app:assembleDebug --no-daemon` after building the web app. The script copies the APK into ignored `release/`; direct Gradle output is `android/app/build/outputs/apk/debug/app-debug.apk`.

A local debug APK was successfully built, signed, installed and launched on a Galaxy A52 running Android 14. The retained artifact in the original sandbox is `release/Lolichan3D-0.1.0-debug.apk`. It is 1,378,058 bytes. A temporary portable Android toolchain was removed after testing; provision it again to rebuild. On Windows, use a short temporary drive mapping if long workspace paths break the SDK manager or Gradle; Android SDK manager 19.0 was verified.

A project-local debug key at `.tools/android-signing/debug.keystore`, if present, is used for compatible debug updates. Keep it private, backed up and out of Git. CI and fresh clones without this key use their own debug signing. Debug APKs are for testing, not a production signing/update strategy. Native painting, SAF file operations and phone performance still need end-to-end verification.

## Known limitations

This is v0.1.0, not the finished product. Painting is UV-based, not a fully projected seam-aware brush engine. Imported materials are simplified; UV-less meshes cannot yet be painted. Model editing is static and transform-based: sculpting, mesh topology editing, boolean operations, advanced masks/blending, true spatial ribbons, project gallery, automatic UV generation and additional accessibility tools remain on the roadmap. The production web build and Android startup are verified; full native interaction and target-phone performance require separate checks.

See `docs/ROADMAP.md`, `docs/ENGINEERING.md`, `docs/ARCHITECTURE.md` and `docs/DEVELOPMENT_HANDOFF.md`.
