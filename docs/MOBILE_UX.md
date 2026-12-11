# Mobile UX direction — v0.2.0

## Reference and decisions

The supplied 41-second Mental Canvas Intro Video shows sketching on a light paper-like background, artwork taking most of the tablet viewport, spatial drawing layers and navigation through architectural, diagrammatic and annotated imagery. Captions describe spatial strokes, 3D navigation, moving strokes and freeform animation. The video is a workflow reference, not a feature-by-feature UI specification or permission to claim parity.

v0.1.0 feedback: persistent saved-status footer consumes space; WebView browser confirmation exposes appassets.androidplatform.net; large generic text buttons and repeated panels impede drawing; users need clear project/backup semantics and a blank spatial canvas.

v0.2.0 implements a canvas-first design with compact dark chrome and pale paper, context-sensitive icon rails, dedicated layer/object controls, clear mode labels, focus mode and custom inspector sheets. Avoid duplicating controls; reserve permanent chrome for high-frequency commands. The status footer is replaced by a small header save indicator and a screen-reader live status. Messages are temporary. Native Back closes the current editor panel/focus state, opens the library, then exits from the library; no browser confirmation for creating artwork.

## Interaction scenarios

| User intention | Current behavior | Verification |
| --- | --- | --- |
| First-time drawing | Blank sketch, brush, no solid object required | Browser E2E |
| Straight or geometric shape | Drag or tap endpoints; dashed preview and first anchor | Browser E2E, unit path tests |
| Create depth | Add a camera-aligned transparent canvas in front/behind; view from other angles | Browser E2E |
| Navigate with limited dexterity | Explicit View mode and camera buttons, optional two-finger pan/pinch | Single-finger controls exercised; physical gestures pending |
| Move artwork or a model | Select object; direct move/rotate/scale drag or axis controls | Browser E2E, undo verified |
| Draw inside model | Real hollow primitive, clipping-aware surface picking | Cutaway UI tested; detailed native surface tests pending |
| Choose color | In-app palette, RGB channels with buttons, hex input | Small-screen browser E2E |
| Create another artwork | Independent local library record; current one preserved | Browser E2E |
| Move to another phone | Export editable backup, open as independent project | Browser E2E; Android SAF pending |
| Save rendered output | PNG; GLB for visible 3D scene | Browser E2E header checks |
| Recover previous version | IndexedDB v1 active workspace migrates to v2 library | Browser E2E |
| Work offline | Bundled native assets / cached website | Browser offline reload; native no permission |
| Small phone | 320 CSS px width, assisted controls, opposite-side layer/object rail | Browser screenshot and overflow check |
| Focus on art | Hide chrome; undo/redo/exit remain | Browser E2E |
| Weak hardware | Economy setting; adaptive 2K/1K sketch cache, on-demand render | Logic and persisted preference checked, physical profiling pending |

## Design gates still outstanding

Real low-end Android and friend usability tests; larger controls and non-drag alternatives on all advanced tools; accessibility-service traversal; editable spatial stroke selection and individual transformations; better brush projection and sparse tile memory; reference image planes; camera bookmarks, playback, presentation; richer layer/mask and sculpting workflows. Do not label this feature set full Mental Canvas/Photoshop/Blender parity.

## Approved v0.3.0 refinement
Preserve 48dp touch targets, larger assisted controls and compact visual chrome; prioritize interaction counts over minimal visible buttons. Four creative workspaces and contextual Inside. Profile switch in dock, direct brush/eraser/line, grouped secondary shapes, preferred hand rail and optional pinned navigation. Remove generic persistent instructions. View is temporary; switching profiles must preserve artwork, camera, selected layer and current tool. Precision currently implements an offset freehand cursor, not the complete magnifier/step workflow. Gallery artwork, templates, import, export, details and revision history are separate views. Version recovery opens a copy. See DEVELOPMENT_HANDOFF and RELIABILITY for exact implementation, evidence and remaining work.
