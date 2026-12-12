<p align="center">
  <img src="docs/media/banner.webp" alt="Lolichan3D — Draw beyond the canvas" width="100%">
</p>

<h3 align="center">Your pocket-sized spatial art studio.</h3>
<p align="center">Sketch in space, paint models, and turn flat illustrations into layered 3D compositions.<br>Designed for fingers, not a desktop workstation.</p>

<p align="center">
  <a href="https://github.com/DarkOrbitWeaver/lolichan3d/releases"><img alt="Download Android APK" src="https://img.shields.io/badge/Android-Download_APK-728BC7?style=for-the-badge&logo=android&logoColor=white"></a>
  <a href="docs/SPATIAL_WORKFLOW.md"><img alt="Quick guide" src="https://img.shields.io/badge/Quick_guide-Explore-343E52?style=for-the-badge"></a>
  <a href="docs/IMAGE_EDITING.md"><img alt="Image editing" src="https://img.shields.io/badge/Image_editing-Tools-343E52?style=for-the-badge"></a>
</p>
<p align="center">
  <img alt="Android 8+" src="https://img.shields.io/badge/Android-8%2B-52617B">
  <img alt="Works offline" src="https://img.shields.io/badge/Works-offline-52617B">
  <img alt="Touch first" src="https://img.shields.io/badge/Touch-first-52617B">
</p>

## A different way to draw

| Sketch & paint | Image studio | Spatial creation |
| :--- | :--- | :--- |
| Freehand, shapes, eraser and editable strokes | Crop, straighten, hide/reveal masks and lasso | Transparent drawing planes and solid 3D ink |
| Paint layers, color picker and blend modes | Separate regions into movable objects, adjust colors and warp corners | Import GLB/OBJ, transform models, create textured reliefs |
| Standard, Assisted and Precision controls | Non-destructive filter stack and original image preservation | Orbit, save viewpoints and play camera journeys |

<p align="center">
  <img src="docs/media/release-sketch.png" width="31%" alt="Spatial sketch editor">
  <img src="docs/media/release-paint.png" width="31%" alt="3D model painting">
  <img src="docs/media/release-gallery.png" width="31%" alt="Project gallery">
</p>
<p align="center"><sub>Actual app captures from editable sample projects. The hero is brand artwork.</sub></p>

## Get creating

1. Download the APK from [Releases](https://github.com/DarkOrbitWeaver/lolichan3d/releases) and install it. Android 8+ and an up-to-date System WebView are required.
2. Open a blank sketch, create a 3D object, or import an illustration from the project library.
3. Switch between Sketch, Paint, View and Model. Tap the profile control for larger or more precise touch controls.
4. For imported images, open **Objects → Edit imported image**.

No account, subscription or internet connection is required by the Android editor.

## Keep your artwork safe

Projects are saved on the device, with checksummed checkpoints, earlier-version recovery and recoverable freehand stroke drafts. Keep an independent copy via **Project library → Export current artwork → Export editable backup**. Export PNG for a picture or GLB for the visible 3D scene.

Local storage is not protection against uninstalling, clearing app data or losing your phone. See [storage and recovery](docs/RELIABILITY.md).

## Development

TypeScript · Preact · Three.js · Android WebView

```sh
npm ci
npm run dev
npm test
npm run build
npm run test:e2e
```

Node.js 22.12+; Android builds require JDK 17, Gradle 8.9 and Android SDK 35. The Windows build helper is `scripts/BuildAndroid.ps1`. Use `-Release` with the original local signing identity for compatible non-debuggable APKs.

[Architecture](docs/ARCHITECTURE.md) · [Roadmap](docs/ROADMAP.md) · [Development handoff](docs/DEVELOPMENT_HANDOFF.md)

## Release scope

The editor supports plane-based spatial art, surface painting, solid ink, image edits and reliefs. Four-corner distortion is mesh-based, and blend modes operate on paint layers within an object. Relief is not full single-image 3D reconstruction. Physical low-end-device performance, full assistive-technology qualification and advanced mesh/vector editing remain open. No promise of zero data loss.
