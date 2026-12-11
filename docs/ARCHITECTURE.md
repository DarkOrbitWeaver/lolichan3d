# Architecture

## Boundaries
- `src/core`: versioned project, immutable command history, bounded plain-data mesh schema, IndexedDB and platform file export. No renderer objects in documents.
- `src/engine`: Three.js viewport, geometry creation, mesh codecs, painting and interchange. Rendering is derived from project state. The live brush preview is cancellable; completed strokes form a history transaction.
- `src/ui`: responsive Preact editor. Explicit mode separates drawing from camera movement; accessibility options change controls and input behavior, not document semantics.
- `android`: single Activity, WebViewAssetLoader and bounded origin-restricted export bridge. Native code does not perform 3D editing.
- `e2e` and `tests`: browser workflow and unit tests respectively.

## Data and budgets
Version 1 projects retain objects, geometry, transforms, paint layers and brush marks. Imported meshes use plain triangle positions, normals, UVs and indices; arbitrary Three.js serialization is not accepted. 32 objects, 8 layers per object, 24 painted layers, 150k stored mesh vertices and 250k marks are provisional limits. Empty layer canvases are allocated lazily; live marks are composited at render boundaries. These budgets are provisional, not measured low-end-phone targets.

## Next engineering decisions
Replace UV-space stamps with seam-aware projected brush coverage. Keep the existing document/command boundary and add tiled caches, scoped deltas and worker-backed expensive operations. Introduce geometry modifiers through explicit command transactions; preserve existing UVs and painting on fixed-topology edits, and require explicit reprojection on topology-changing edits. Split the main UI into feature panels as those systems grow.

The web service worker caches only the bundled same-origin application; native WebView skips service worker registration because the assets are already packaged.
