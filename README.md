<p align="center">
  <img src="docs/media/banner.webp" alt="Lolichan3D — Draw beyond the canvas. Brand illustration." width="100%">
</p>

<h1 align="center">Lolichan3D</h1>
<p align="center"><b>Draw beyond the canvas.</b><br>Offline spatial sketching and 3D painting, designed for your phone.</p>
<p align="center"><a href="https://github.com/DarkOrbitWeaver/lolichan3d/releases"><b>Get the Android APK</b></a> · <a href="#getting-started">Getting started</a> · <a href="#development">Development</a></p>

## Create in your own space

Draw on transparent canvases, arrange them in 3D space, paint models and explore your artwork from different angles. No account or internet connection is required by the Android app.

- **Sketch:** freehand drawing, eraser, precision shapes, imported PNG/JPEG illustration planes and individual stroke selection.
- **Spatial ink:** solid 3D strokes with adjustable depth, or one-finger point-by-point paths.
- **Paint:** color UV-mapped 3D surfaces, with independent layers and a custom color palette.
- **Model:** create primitives, import GLB/OBJ files, move, rotate and scale objects.
- **View:** navigate with one finger, camera buttons or optional pinch gestures; save and animate camera viewpoints.
- **Make it yours:** Standard, Assisted and Precision profiles, adjustable tool placement and focus mode.
- **Keep your work:** separate local projects, verified save checkpoints, interrupted-stroke recovery and editable backups.

## Inside the app

<p align="center">
  <img src="docs/media/release-sketch.png" width="31%" alt="Actual spatial sketch editor with an alpine landscape">
  <img src="docs/media/release-paint.png" width="31%" alt="Actual 3D paint editor with a decorated ceramic sphere">
  <img src="docs/media/release-gallery.png" width="31%" alt="Actual project library with artwork previews">
</p>

These are genuine browser captures of the current application, using editable sample projects rendered by its own engine. The banner is brand artwork, not a screenshot.

See the [spatial artwork guide](docs/SPATIAL_WORKFLOW.md) for illustration importing, stroke editing, 3D ink, relief creation and camera journeys.

## Getting started

1. Install the latest signed test APK from the developer, or download it from [Releases](https://github.com/DarkOrbitWeaver/lolichan3d/releases) once an APK has been attached. You can also build from source. Android 8.0 or newer and a current Android System WebView are required.
2. Open the APK on your phone. Android may ask you to allow installation from the application you opened it with.
3. Start sketching, or tap the project-library icon to create a model project or import an existing artwork.
4. Use the profile button in the bottom dock if you prefer larger or more precise controls.

The app saves artwork locally. Use **Project library → Export current artwork → Export editable backup** to keep an independent copy. Export PNG for a picture or GLB for the visible 3D scene.

## Your artwork stays yours

The bundled Android app requests no Internet permission. Native checksummed storage retains three recent revisions; interrupted strokes can be recovered when journaled data is available. You can open earlier versions as separate copies. Keep external backups for protection against uninstalling, clearing app data or losing your device. See [recovery and storage](docs/RELIABILITY.md) for details and limits.

## Credits

Developed by **DarkOrbitWeaver**. Special thanks to **Moreno lkfat**.

[♡ Support the project on Ko-fi](https://ko-fi.com/darkorbitweaver) — entirely optional.

The in-app About screen is available from the project library. [Launch preview](docs/media/release-launch.png) · [About preview](docs/media/release-about.png)

## Development

Built with TypeScript, Preact, Three.js and a lightweight Android WebView shell.

```sh
npm ci
npm run dev
npm test
npm run build
npm run test:e2e
```

Requires Node.js 22.12+; the production website is in `dist/`. For Android, use JDK 17, Gradle 8.9, Android SDK 35 and build-tools 35.0.0 (34.0.0 may also be needed by AGP). `BuildAndroid.cmd` builds and verifies the APK; `scripts/BuildAndroid.ps1 -Install` also installs it on a connected device. The original workspace retains the portable toolchain and private debug signing key under ignored `.tools/`.

[Architecture](docs/ARCHITECTURE.md) · [Roadmap](docs/ROADMAP.md) · [Development handoff](docs/DEVELOPMENT_HANDOFF.md)

## Status

Lolichan3D is under active development. Current versions are signed debug test builds, not production-qualified releases. Spatial sketching uses editable paint marks on movable planes and solid 3D ink paths. Image-to-geometry conversion creates textured reliefs, not full semantic 3D reconstruction. Advanced vector brush editing, seam-aware painting, sculpting and topology editing are still planned. Full physical-device accessibility and low-end performance validation remain outstanding.

<p align="center"><img src="public/brand/publisher.webp" width="180" alt="DarkOrbitWeaver"></p>
