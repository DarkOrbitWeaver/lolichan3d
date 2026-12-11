export type Point = [number, number];
export type DrawingTool = "brush" | "erase" | "line" | "rectangle" | "ellipse";
export function shapePath(
  tool: DrawingTool,
  start: Point,
  end: Point,
  spacing: number,
): Point[] {
  const [x, y] = start,
    [ex, ey] = end;
  const step = Math.max(1, spacing);
  const out: Point[] = [start];
  function segment(a: Point, b: Point) {
    const n = Math.max(
      1,
      Math.min(1000, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)),
    );
    for (let i = 1; i <= n; i++)
      out.push([
        a[0] + ((b[0] - a[0]) * i) / n,
        a[1] + ((b[1] - a[1]) * i) / n,
      ]);
  }
  if (tool === "rectangle") {
    const corners: Point[] = [start, [ex, y], end, [x, ey], start];
    for (let i = 1; i < corners.length; i++)
      segment(corners[i - 1], corners[i]);
  } else if (
    tool === "ellipse" &&
    Math.abs(ex - x) > 1 &&
    Math.abs(ey - y) > 1
  ) {
    const rx = (ex - x) / 2,
      ry = (ey - y) / 2,
      cx = x + rx,
      cy = y + ry;
    const count = Math.max(
      24,
      Math.min(
        1800,
        Math.ceil((2 * Math.PI * Math.max(Math.abs(rx), Math.abs(ry))) / step),
      ),
    );
    out.length = 0;
    for (let i = 0; i <= count; i++) {
      const a = (i / count) * Math.PI * 2;
      out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    }
  } else segment(start, end);
  return out;
}
