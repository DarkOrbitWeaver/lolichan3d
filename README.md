# Lolichan3D — v0.3.0

A mobile-first offline creative 3D editor for spatial sketching, surface painting and shape editing. One shared TypeScript/Preact/Three.js codebase and a minimal Android WebView shell. No backend, account or paid service.

## Quick start

- **Sketch:** start a blank sketch from the project library. Draw on the empty paper, use the brush, eraser, straight line, rectangle or ellipse. Drag a shape or tap two endpoints. Add a transparent canvas in front of/behind the current view, orbit, then draw on the new canvas.
- **Paint:** select a solid model and paint its UV-mapped surface. Import self-contained GLB or OBJ from the project library or Shapes panel.
- **View:** one finger orbits/pans in View mode. Two fingers pan and pinch in any mode; a second finger cancels the tentative stroke or transform. Buttons provide single-finger alternatives.
- **Shape:** add primitives, select objects, drag to move/rotate/scale, or use exact axis controls. Layers and Objects live on the opposite rail.
- **Inside:** toggle a temporary cutaway to paint actual internal surfaces of hollow geometry.
- **Focus:** maximize artwork with only undo/redo/exit controls.
- **Projects:** tap the four-square icon or title. Independent local projects autosave; creating a new project does not replace the old one. Export editable .loli3d backup, open backup as a new project, export GLB or save PNG. The current project thumbnail is captured on opening the library.
- **Preferences:** larger assisted controls, left/right rail placement, light/dark paper, grid and economy rendering. Settings persist locally. Color selection is in-app, with palette/RGB/hex controls.

## Development

On the original sandbox, double-click Start.cmd or Build.cmd. Elsewhere use Node 22.12+:

```sh
npm ci
npm run dev
npm test
npm run build
npm run test:e2e
```

Production web assets are in dist/. Serve over HTTPS or localhost; the service worker caches them after the initial visit.

## Android

The original sandbox retains checksum-verified portable JDK 17, Gradle 8.9, Android SDK 35, build-tools 34/35 and ADB under .tools/android-build. BuildAndroid.cmd invokes scripts/BuildAndroid.ps1, automatically handles Windows long-path drive mapping, builds web assets, verifies APK signatures and copies the result to release/. Use the PowerShell script with -Install to install on exactly one authorized device, or -SkipWeb only after a fresh verified web build.

Previous test APK: release/Lolichan3D-0.2.0-debug.apk. It has no Internet permission and uses the existing local debug signing key in .tools/android-signing/debug.keystore for compatible updates. Keep the key private and out of Git. Do not remove the toolchain/caches during active development. Production signing is a future release task.

## Current limitations

Spatial sketching uses transparent, movable drawing planes with saved brush marks, not unrestricted volumetric strokes or a full vector scene editor. Canvas texture resolution is adaptive, not infinitely sharp. Surface painting is still UV-based; automatic UV unwrap, seam-aware projection, full imported material preservation, advanced sculpting, mesh topology and boolean editing, true spatial ribbons, stroke-level transforms, image reference import, camera bookmarks and animation remain on the roadmap. Native v0.2.0 compilation/signature/installation are verified; full native interaction and low-end target-phone profiling still require real-device testing.

See docs/ARCHITECTURE.md, docs/MOBILE_UX.md, docs/ROADMAP.md, docs/ENGINEERING.md and docs/DEVELOPMENT_HANDOFF.md.

## v0.3.0 — Creative Experience & Reliability
Four creative workspaces (Sketch, Paint, View, Model), contextual Inside, a quick Standard/Assisted/Precision switch, compact drawing tools, optional focus controls and searchable project gallery. Use the profile button in the dock; tap View again to resume the previous workspace. Native Android saves now use an independent checksummed checkpoint store, with three recent versions and recoverable live stroke drafts. Web uses IndexedDB v4. Open older versions as separate copies. See docs/RELIABILITY.md for the precise protection contract and limitations. APK: release/Lolichan3D-0.3.0-debug.apk. Keep the existing portable toolchain and debug signing key. This is a testing milestone, not production release certification.
