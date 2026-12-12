# Spatial artwork — v0.4.0

## Start with a blank sketch
Sketch remains the default. Use the existing brush, eraser and precision shapes on a transparent plane. The + tool creates planes in front of or behind the current view, or imports an illustration.

## Illustration planes
Choose Sketch → + → Import PNG / JPG, Model → Add object → Import PNG / JPG, or Project library → Import → Import illustration. Images are locally decoded, bounded to 16 megapixels before decoding, and downsampled to at most 1024 pixels on the longest edge for mobile memory. The original source file is untouched. PNG transparency and JPEG images are embedded in editable project backups. The object can be moved, rotated, resized and painted. Use View to orbit around it.

## Individual strokes
Sketch → More drawing tools → Select strokes. Tap a recent stroke on the active unlocked layer to select; drag to reposition. The selection has an outline, and Selected stroke actions exposes directional nudge and delete. Each completed move is undoable. Newly created brush/shape marks share a stable stroke identity; old ungrouped dabs have no reliable stroke boundaries and cannot be individually selected. Erasers remain ordered raster operations, so moving a stroke relative to later erase marks can change its appearance. This is not a full vector brush engine.

## Solid 3D ink
Sketch → More drawing tools → 3D ink. Depth along stroke determines how much a continuous finger gesture recedes or approaches. Draw 3D ink creates a genuine curved tube, not a painted plane. Alternatively, Place 3D path points exposes a compact depth control; change depth and tap the next point, undo a point, finish, or cancel. This supports arbitrary point-by-point nonplanar paths with one finger. Finish or cancel before changing tools or projects; unfinished 3D paths are not durable drafts. Completed strokes are compact control-point records and generate geometry on demand. In Model/Objects, individual 3D ink objects can be transformed or deleted. Limits: 128 3D ink objects, 256 points each, 16,384 total points, alongside 32 ordinary scene objects. Current continuous gesture path uses a depth slope; a touchscreen alone cannot observe physical 3D depth.

## Relief conversion
Select an illustration in Objects, adjust Relief depth, tap Create 3D relief. A textured mesh is generated locally from the image luminance and alpha. The original image object remains in the project (hidden), and undo reverses the operation. This is a height-map relief, not semantic AI reconstruction of hidden geometry, nor a watertight sculptable solid. Use an actual 3D model when a complete object is required.

## Camera journey
Enter View → View controls → Camera journey. Save current view, close panel, navigate, save another view. Play journey interpolates target, radius and orbit angles between the saved viewpoints; set transition duration, tap Stop or touch canvas to interrupt. Up to 24 bookmarks per project. The sequence is stored in the editable backup; no video encoder or GLB camera animation export yet.

## Reliability
Completed operations use the existing validated immutable document, undo/redo and checksummed native/web snapshot store. Embedded image encoding and dimensions are validated before decoding; image and mesh budgets remain bounded. Existing project files remain readable. Export waits for embedded images. Current limitations: no automatic 3D path draft journal, no durable undo history across restart, no claim of low-end phone performance before real-device profiling. Keep external backups.
