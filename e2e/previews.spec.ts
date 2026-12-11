import { test, expect, type Page } from "@playwright/test";
import {
  model,
  layer,
  validate,
  type Dab,
  type Model,
  type Project,
} from "../src/core/document";

type Point = [number, number];
const ink = "#344966";
function pen(dabs: Dab[], points: Point[], color: string, radius = 0.003) {
  function mark(x: number, y: number) {
    dabs.push({
      u: x,
      v: 1 - y,
      size: radius,
      opacity: 1,
      color,
      erase: false,
    });
  }
  mark(...points[0]);
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1],
      [xx, yy] = points[i];
    const n = Math.max(1, Math.ceil(Math.hypot(xx - x, yy - y) / radius));
    for (let j = 1; j <= n; j++)
      mark(x + ((xx - x) * j) / n, y + ((yy - y) * j) / n);
  }
}
function fill(dabs: Dab[], polygon: Point[], color: string) {
  // Scanline brush strokes: real, editable paint dabs, not a baked screenshot.
  const radius = 0.007;
  for (
    let y = Math.min(...polygon.map((p) => p[1]));
    y <= Math.max(...polygon.map((p) => p[1]));
    y += radius
  ) {
    const hits: number[] = [];
    for (let i = 0; i < polygon.length; i++) {
      const [x, a] = polygon[i],
        [xx, b] = polygon[(i + 1) % polygon.length];
      if ((a <= y && b > y) || (b <= y && a > y))
        hits.push(x + ((xx - x) * (y - a)) / (b - a));
    }
    hits.sort((a, b) => a - b);
    for (let i = 1; i < hits.length; i += 2)
      pen(
        dabs,
        [
          [hits[i - 1], y],
          [hits[i], y],
        ],
        color,
        radius,
      );
  }
}
function polygon(dabs: Dab[], points: Point[], color: string, outline = ink) {
  fill(dabs, points, color);
  pen(dabs, [...points, points[0]], outline, 0.002);
}
function circle(dabs: Dab[], cx: number, cy: number, r: number, color: string) {
  const pts = Array.from(
    { length: 64 },
    (_, i) =>
      [
        cx + r * Math.cos((i * Math.PI) / 32),
        cy + r * Math.sin((i * Math.PI) / 32),
      ] as Point,
  );
  fill(dabs, pts, color);
}
function plane(name: string, z: number, scale: number): Model {
  const o = model("sketch");
  o.name = name;
  o.position = [0, 0.18, z];
  o.scale = [scale, scale, scale];
  o.layers = [layer(name)];
  return o;
}
function landscape(): Project {
  const front = plane("Foreground", 0, 0.9),
    mid = plane("Mountain ridge", -0.32, 0.97),
    back = plane("Sky", -0.7, 1.05);
  let d = back.layers[0].dabs;
  circle(d, 0.7, 0.23, 0.09, "#d6a86e");
  polygon(
    d,
    [
      [0.09, 0.63],
      [0.25, 0.36],
      [0.36, 0.51],
      [0.48, 0.27],
      [0.64, 0.52],
      [0.75, 0.39],
      [0.91, 0.63],
      [0.91, 0.71],
      [0.09, 0.71],
    ],
    "#b5c4d6",
    "#849ab4",
  );
  polygon(
    d,
    [
      [0.4, 0.4],
      [0.48, 0.27],
      [0.56, 0.4],
      [0.49, 0.37],
      [0.46, 0.39],
    ],
    "#f4f3ef",
    "#dbe2e9",
  );
  d = mid.layers[0].dabs;
  polygon(
    d,
    [
      [0.08, 0.67],
      [0.25, 0.49],
      [0.42, 0.64],
      [0.63, 0.47],
      [0.92, 0.68],
      [0.92, 0.76],
      [0.08, 0.76],
    ],
    "#91aaa9",
    "#6c8c91",
  );
  for (let i = 0; i < 5; i++) {
    const y = 0.76 + i * 0.026;
    pen(
      d,
      [
        [0.15 + i * 0.045, y],
        [0.85 - i * 0.045, y],
      ],
      "#90a9bc",
      0.0018,
    );
  }
  d = front.layers[0].dabs;
  // A little cabin on the shore, with separate foreground tree forms.
  polygon(
    d,
    [
      [0.3, 0.64],
      [0.49, 0.49],
      [0.68, 0.64],
      [0.66, 0.77],
      [0.32, 0.77],
    ],
    "#e7d6b7",
  );
  polygon(
    d,
    [
      [0.26, 0.65],
      [0.49, 0.45],
      [0.72, 0.65],
      [0.65, 0.65],
      [0.49, 0.52],
      [0.32, 0.65],
    ],
    "#607b9c",
  );
  polygon(
    d,
    [
      [0.45, 0.65],
      [0.53, 0.65],
      [0.53, 0.77],
      [0.45, 0.77],
    ],
    "#778b9c",
  );
  for (const x of [0.35, 0.58]) {
    polygon(
      d,
      [
        [x, 0.67],
        [x + 0.055, 0.67],
        [x + 0.055, 0.72],
        [x, 0.72],
      ],
      "#f2c77f",
    );
    pen(
      d,
      [
        [x + 0.0275, 0.67],
        [x + 0.0275, 0.72],
      ],
      ink,
      0.0017,
    );
  }
  for (const [x, y, s] of [
    [0.16, 0.79, 0.19],
    [0.77, 0.8, 0.23],
    [0.87, 0.77, 0.13],
  ]) {
    pen(
      d,
      [
        [x, y - s],
        [x, y + 0.025],
      ],
      "#465f62",
      0.003,
    );
    for (let i = 0; i < 3; i++) {
      const top = y - s + i * s * 0.2,
        w = s * (0.25 + i * 0.06);
      polygon(
        d,
        [
          [x, top],
          [x - w, top + s * 0.47],
          [x + w, top + s * 0.47],
        ],
        "#537c79",
        "#426767",
      );
    }
  }
  pen(
    d,
    [
      [0.12, 0.83],
      [0.33, 0.81],
      [0.55, 0.84],
      [0.86, 0.82],
    ],
    "#6d8d90",
    0.002,
  );
  return validate({
    version: 1,
    name: "Alpine study",
    objects: [front, mid, back],
  });
}
function ceramic(): Project {
  const o = model("sphere");
  o.name = "Ceramic sphere";
  o.color = "#dce6e8";
  o.layers = [layer("Cobalt decoration"), layer("Gold accent")];
  const d = o.layers[0].dabs;
  for (const v of [0.25, 0.3, 0.7, 0.75])
    pen(
      d,
      [
        [0.001, v],
        [0.999, v],
      ],
      "#365a87",
      0.0045,
    );
  for (let i = 0; i < 12; i++) {
    const x = (i + 0.5) / 12;
    const points = Array.from({ length: 40 }, (_, j) => {
      const a = (j * Math.PI) / 20;
      return [x + 0.029 * Math.sin(a), 0.5 + 0.125 * Math.cos(a)] as Point;
    });
    pen(d, [...points, points[0]], "#3d6695", 0.003);
    circle(d, x, 0.5, 0.009, "#365a87");
  }
  for (const v of [0.275, 0.725])
    pen(
      o.layers[1].dabs,
      [
        [0.001, v],
        [0.999, v],
      ],
      "#c99e62",
      0.002,
    );
  return validate({ version: 1, name: "Cobalt ceramic", objects: [o] });
}
async function open(page: Page, p: Project) {
  await page.locator("input[accept='.loli3d']").setInputFiles({
    name: p.name + ".loli3d",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(p)),
  });
  await expect(page.locator(".brand-launch")).toHaveCount(0);
  await expect(page.locator(".busy-overlay")).toHaveCount(0);
  await expect(page.locator(".project-title strong")).toHaveText(p.name);
  await expect(page.locator(".sr-only")).toHaveText("Saved locally");
  await expect(page.locator(".toast")).toHaveCount(0, { timeout: 6000 });
  await page.waitForTimeout(100);
}
test("capture real editor release previews from isolated sample documents", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".brand-launch")).toHaveCount(0);
  await expect(page.locator(".sr-only")).toHaveText("Saved locally");
  await open(page, landscape());
  await page.getByRole("button", { name: "Navigation", exact: true }).click();
  for (let i = 0; i < 5; i++)
    await page.getByRole("button", { name: "Zoom out", exact: true }).click();
  await page.getByRole("button", { name: "Navigation", exact: true }).click();
  await page.screenshot({ path: "test-results/release-sketch.png" });
  await page.getByRole("button", { name: "Focus mode", exact: true }).click();
  await page.screenshot({ path: "test-results/release-focus.png" });
  await page
    .getByRole("button", { name: "Exit focus mode", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Project library", exact: true })
    .click();
  await expect(page.locator(".project-preview").first()).toBeVisible();
  await page
    .getByRole("button", { name: "Back to editor", exact: true })
    .click();
  await open(page, ceramic());
  await page.getByRole("button", { name: "Navigation", exact: true }).click();
  for (let i = 0; i < 2; i++)
    await page.getByRole("button", { name: "Zoom out", exact: true }).click();
  await page.getByRole("button", { name: "Navigation", exact: true }).click();
  await page.screenshot({ path: "test-results/release-paint.png" });
  await page
    .getByRole("button", { name: "Project library", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: /Cobalt ceramic/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Alpine study/ }),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/release-gallery.png" });
});
