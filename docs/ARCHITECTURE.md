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

## v0.2.0 changes
The project document remains version 1 for backward compatibility; shape 'sketch' adds transparent paint surfaces. The scene uses camera-aligned planes with model transforms and UV-space dab data. PaintSurface supports configurable cache resolution (2K for up to six sketch surface/layer slots, 1K otherwise or in Economy). This is a regenerable raster cache, not vector fidelity. The renderer's input controller supports two-point geometry paths, cancelable live preview, multi-touch navigation and transactional direct transforms. src/core/library.ts owns IndexedDB v2 metadata/individual document records and serial writes; legacy 'active' migrates to a new library entry. Thumbnail metadata is updated on library opening. src/core/storage.ts now only handles platform file export. UI primitives, icons, color picker and project library are separate modules. Native shell delegates Back to window.LolichanBack and bundles shared assets. Portable Android toolchain is retained in .tools/android-build; BuildAndroid.ps1 maps a temporary drive to avoid Windows path limits.

## v0.3.0 checkpoint
core/revisions.ts handles snapshot checksums and verified fallback; core/draft.ts validates recoverable stroke deltas; core/library.ts owns web v4 transactions and native migration; core/native-store.ts provides serialized bounded message protocol. Android ProjectStore.java is authoritative for native artwork. Native export verifies transferred checksums. UI uses gallery subviews and workspace profile preferences. See RELIABILITY.md for retention, acknowledgment and failure semantics. Full incremental committed-operation journal, durable undo, Trash and cross-tab locking remain open.

## v0.4.0 spatial document extensions
Optional image payload (validated PNG/JPEG data URL and dimensions), per-dab strokeId, compact local-space ink point/radius records and camera bookmarks extend version-1 documents. Older project inputs remain readable; older applications do not support new feature payloads, so do not downgrade a new project. core/image-data.ts validates image headers and bounds before decode; engine/spatial.ts owns import normalization, UV stroke translation, tube generation and relief mesh creation, and interpolated camera poses. PaintSurface composites images under paint layers and exposes a readiness promise for export. Viewport provides one-finger stroke selection/move, real 3D ink, depth-adjustable point paths and cancellable camera journeys. See SPATIAL_WORKFLOW.md for operation limits; native storage protocol unchanged.
