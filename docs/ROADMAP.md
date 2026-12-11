# Product roadmap

## Non-negotiable
One-finger operation, optional assisted controls, responsive portrait/landscape, offline Android, non-destructive paint layers, reliable editable projects, low-end hardware budget. No account or hosted API needed.

## Release gates
1. Technical slice: primitives, actual interior surface, drawing plane, raycast painting, import/export, undo/recovery, single-finger controls. Test on a real phone.
2. Painting: seam-aware surface projection, sparse tiled layers, brush spacing/pressure, stamps, fill, gradients, selections, masks, blending, UV editor, texture import, full material preservation.
3. Modeling: parameterized primitives, transforms, snapping, grouping, gizmos with button alternatives, extrude/inset/bevel, Manifold WASM booleans and robust hollowing; topology changes preserve or explicitly reproject paint.
4. Interior: clipping-aware picking, isolation, walk-inside, real cavity/shell geometry, section and independent interior materials.
5. Spatial illustration: independent layered planes, depth-aware ribbons/tubes, perspective guides and camera bookmarks.
6. Sculpt: fixed topology brushes, symmetry and masking; later local remeshing with bounded memory. BVH acceleration and workers after profiling.
7. Project library: gallery, durable Android storage, versioned archive, recovery revisions, validated imports and exports. Add glTF/PNG/JPEG/WebP/STL support as appropriate.
8. APK: native WebViewAssetLoader, SAF file picker, offline assets, restricted origin, renderer restart, signed release. Test TalkBack, Switch Access, touch, low-memory, rotation and airplane mode.
9. Polish: high contrast, larger controls, magnifier, offset cursor, tap/stamp and point-to-point alternatives, left/right layouts, configurable sensitivity and reduced motion.
10. Release: measure actual target hardware (provisional 2–3 GB RAM Android 10+ WebGL2). Aim for 30 FPS, <50 ms stroke response, <15 MB APK; not guaranteed. Verify independent viewer export, context loss and storage recovery.

Use lazy modules, bounded resource caches and on-demand render. Do not advertise a feature as complete until it is exercised end to end.
