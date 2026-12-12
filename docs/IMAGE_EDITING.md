# Imported image studio

Select a PNG/JPEG illustration in Objects, then choose Edit imported image. The original bitmap remains embedded and untouched by edits (import normalization limits the longest edge to 1024 px).

| Tool | Workflow |
| --- | --- |
| Crop | Adjust four margins; straighten with angle control. Reset restores crop/angle. |
| Mask | Choose Hide or Reveal, adjust brush size and draw with a finger. Source image alpha is edited separately from paint layers. |
| Select | Draw a closed lasso on the image; Separate selection creates an independent movable spatial object and cuts the selected region from the original composite. Move/rotate/scale it in Model. Restore cut regions and undo are available. |
| Warp | Drag four corner handles or use left/right perspective presets. Reset restores the rectangle. |
| Adjust | Add brightness, contrast, saturation, hue, blur, grayscale or sepia. Adjust values, enable/disable, remove or clear individual steps. The stack is evaluated in insertion order. |
| Layers | Image opacity, paint layer opacity, normal/multiply/screen/overlay/soft-light paint-layer blending. |

Completed edits use existing validated document, undo/redo and checkpoint storage. Editable backups include the image and edit metadata. Selection outlines and active touch gestures are transient. Source masks, crop and cutouts use normalized image-plane coordinates; changing crop or straighten after masking can change alignment. Warp is a four-corner two-triangle mesh distortion, not a full projective resampler or free-form mesh lattice. Region transforms apply to the separated object. No semantic automatic segmentation, cross-object Photoshop blend modes or adjustment reordering. Keep backups. Physical device and low-memory workload qualification remain outstanding.
