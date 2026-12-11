# Development handoff — 2026-12-11, v0.2.0

## Current baseline

RAMCA starter-project/lolichan3d, main. v0.1.0 established painting, primitives, layers, import/export, persistence and offline Android. User supplied two screenshots of the generic native browser confirmation and a 41-second Mental Canvas Intro Video with captions, requesting canvas-first UX, free-space drawing, icons, focus mode, clearer file backup and a new APK. See MOBILE_UX.md.

## Completed v0.2.0

- Blank sketch as first-class project; transparent camera-aligned spatial canvases at different depths, independent layers, face canvas, orbit and direct transform controls.
- Brush/eraser/line/rectangle/ellipse, optional drag or two-point shape entry with guide and transactional undo; two-finger pan/pinch cancels tentative one-finger operation.
- Canvas-first chrome, opposite-side contextual rails, focus mode, in-app inspector sheets, custom palette/RGB/hex controls, separate project library, actual artwork previews, editable backups, PNG/GLB export and no browser new-project confirmation.
- IndexedDB v2 project library retains separate works and migrates legacy active artwork. Opening backup creates a new project. Settings persist, economy preview is available and 2K sketch texture caches fall back to 1K for larger sketch-layer counts.
- Native Android Back delegates to app navigation; versionCode 2/versionName 0.2.0.
- Retained portable checksum-verified JDK 17, Gradle 8.9, Android SDK manager 19.0, SDK 35 and build-tools 34/35, ADB and Gradle cache under ignored .tools/android-build. scripts/BuildAndroid.ps1 uses short temporary drive mapping, reuses local signing key, verifies output and supports -Install. No global installation. Do not delete toolchain during active development.

## Verification

- Production TypeScript/Vite build succeeded. Main JS approx 160 KB gzip; Vite reports a nonfatal chunk-size warning.
- Ten unit tests passed (document/history, geometry, mesh codec, precision shapes).
- Three Playwright workflows passed, including dispatched touch strokes, two-tap line, ellipse, layer creation, focus, separate projects, spatial depth, drag move/rotate/scale with undo, OBJ import, GLB/PNG/backup export, offline reload, backup re-open, old database migration, 320px layout, in-app color adjustment and persisted assisted/economy settings. No unexpected browser dialogs or page errors in the main workflow.
- Visual inspection of actual browser screenshots test-results/spatial-editor.png, spatial-focus.png, project-library.png and small-screen.png; improved raster resolution and rail arrangement based on the results.
- npm audit: zero reported vulnerabilities.
- Native debug build successful and signature verified. Final APK release/Lolichan3D-0.2.0-debug.apk, 1,583,326 bytes, SHA-256 45B51C752A7BB0190089B0EDC6E29AB358507CF43A893A5C905165AC691B59E8. Same signing certificate as v0.1.0, no requested permissions, installed in-place on authorized Galaxy A52 Android 14 using adb install -r. Final activity launch accepted; phone was dozing/locked, so native v0.2.0 rendering and interaction cannot be claimed verified. v0.1.0 native screenshot and startup were previously verified.
- Final BuildAndroid.ps1 run remapped L: and removed mapping afterward; tools, caches and signing key retained. Previous APK preserved for reference (Android version downgrade is not an in-place rollback without special handling).

## First unfinished items

1. On unlocked phone, exercise new app startup/migration, real finger drawing, two-finger navigation, process recovery, native backup/import/export via SAF, Back, orientation and airplane mode. Test friend's actual low-end phone; do not infer performance from A52 or desktop emulation.
2. Upgrade spatial sketch representation: individual editable vector strokes, selection/repositioning, import reference images, camera bookmarks and animation. Current free-space drawing is plane-based, not arbitrary 3D volume.
3. Proper projected seam-aware painting, sparse tiles and bounded autosave/history; improve imported material preservation and automatic UV mapping.
4. Actual sculpting and non-destructive geometry/boolean/hollowing, rich layers/masks, advanced precision accessibility.
5. Release signing and distribution, project library management/deletion, durable backups, direct user feedback and visual polish. Keep roadmap and verification evidence current.

Historical CI runs 48875624722 and 48875974924 had startup_failure before jobs. Local Android builds now succeed independently. Native Java deprecation note is nonfatal. No claim of complete creative-suite parity.
