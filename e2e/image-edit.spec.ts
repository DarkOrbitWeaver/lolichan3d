import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function saved(page: Page) {
  await expect(page.locator(".sr-only")).toHaveText("Saved locally");
  await expect(page.locator(".brand-launch")).toHaveCount(0);
}
async function btn(page: Page, name: string) {
  await page.getByRole("button", { name, exact: true }).click();
}
async function draw(page: Page, points: [number, number][], cancel = false) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: points[0][0], y: points[0][1] }],
  });
  for (const [x, y] of points.slice(1))
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y }],
    });
  await cdp.send("Input.dispatchTouchEvent", {
    type: cancel ? "touchCancel" : "touchEnd",
    touchPoints: [],
  });
  await cdp.detach();
}
async function art(page: Page) {
  return Buffer.from(
    await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 160;
      c.height = 120;
      const x = c.getContext("2d")!;
      x.fillStyle = "#365b9d";
      x.fillRect(0, 0, 80, 120);
      x.fillStyle = "#e1a36f";
      x.fillRect(80, 0, 80, 120);
      x.fillStyle = "#f5e8c9";
      x.beginPath();
      x.arc(80, 60, 30, 0, Math.PI * 2);
      x.fill();
      return c.toDataURL("image/png").split(",")[1];
    }),
    "base64",
  );
}
async function backup(page: Page) {
  await btn(page, "Project library");
  await btn(page, "Export current artwork");
  const event = page.waitForEvent("download");
  await btn(page, "Export editable backup");
  const path = await (await event).path();
  const doc = JSON.parse(await readFile(path!, "utf8"));
  await btn(page, "Back to editor");
  return doc;
}
async function imagePanel(page: Page, tab?: string) {
  await btn(page, "Objects");
  await btn(page, "Edit imported image");
  if (tab) await page.getByRole("tab", { name: tab, exact: true }).click();
}
test("touch-first imported image editing is non-destructive and durable", async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await saved(page);
  await page
    .locator("input[accept='.png,.jpg,.jpeg']")
    .setInputFiles({
      name: "Poster.png",
      mimeType: "image/png",
      buffer: await art(page),
    });
  await saved(page);
  let doc = await backup(page),
    source = doc.objects.find((o: any) => o.name === "Poster");
  const initialScale = [...source.scale];
  expect(source.image.edit).toBeUndefined();
  // Direct four-corner perspective manipulation with a finger.
  await imagePanel(page, "Warp");
  await btn(page, "Edit corners");
  let box = (await page.locator("canvas").boundingBox())!,
    start: [number, number] = [
      box.x + box.width * 0.11,
      box.y + box.height * 0.344,
    ];
  await draw(page, [start, [start[0] + 24, start[1] + 18]]);
  await saved(page);
  doc = await backup(page);
  source = doc.objects.find((o: any) => o.name === "Poster");
  expect(source.image.edit.warp).toBeTruthy();
  expect(source.image.edit.warp[0]).not.toEqual([0, 1]);
  // Crop and straighten; crop physically trims the plane rather than stretching it.
  await imagePanel(page, "Crop");
  await page.getByRole("slider", { name: "Crop left" }).fill("0.1");
  await page.getByRole("slider", { name: "Crop right" }).fill("0.05");
  await page.getByRole("slider", { name: "Straighten" }).fill("6");
  await saved(page);
  doc = await backup(page);
  source = doc.objects.find((o: any) => o.name === "Poster");
  expect(source.image.edit.crop).toEqual([0.1, 0, 0.85, 1]);
  expect(source.image.edit.straighten).toBe(6);
  expect(source.scale[0]).toBeCloseTo(initialScale[0] * 0.85, 4);
  // Non-destructive hide/reveal mask with actual touch input.
  await imagePanel(page, "Mask");
  await page.getByRole("slider", { name: "Mask brush size" }).fill("36");
  await btn(page, "Hide brush");
  box = (await page.locator("canvas").boundingBox())!;
  const cx = box.x + box.width / 2,
    cy = box.y + box.height / 2;
  await draw(page, [
    [cx - 25, cy],
    [cx, cy],
    [cx + 25, cy],
  ]);
  await saved(page);
  doc = await backup(page);
  source = doc.objects.find((o: any) => o.name === "Poster");
  const hidden = source.image.edit.mask.length;
  expect(hidden).toBeGreaterThan(1);
  expect(source.image.edit.mask.every((m: any) => !m.reveal)).toBe(true);
  await imagePanel(page, "Mask");
  await btn(page, "Reveal brush");
  await draw(page, [
    [cx, cy - 8],
    [cx, cy + 8],
  ]);
  await saved(page);
  doc = await backup(page);
  source = doc.objects.find((o: any) => o.name === "Poster");
  expect(source.image.edit.mask.length).toBeGreaterThan(hidden);
  expect(source.image.edit.mask.at(-1).reveal).toBe(true);
  // Editable Photoshop-style adjustment stack and layer blend.
  await imagePanel(page, "Adjust");
  await btn(page, "+ Brightness");
  await btn(page, "+ Saturation");
  await btn(page, "+ Blur");
  await page.getByRole("slider", { name: "Brightness amount" }).fill("22");
  await page.getByRole("slider", { name: "Saturation amount" }).fill("35");
  await page.getByRole("slider", { name: "Blur amount" }).fill("1.5");
  await saved(page);
  await page.getByRole("tab", { name: "Layers" }).click();
  await page.getByRole("slider", { name: "Image opacity" }).fill("0.8");
  await page.getByRole("button", { name: "Multiply", exact: true }).click();
  await saved(page);
  doc = await backup(page);
  source = doc.objects.find((o: any) => o.name === "Poster");
  expect(source.image.edit.opacity).toBe(0.8);
  expect(
    source.image.edit.adjustments.map((a: any) => [a.kind, a.value]),
  ).toEqual([
    ["brightness", 22],
    ["saturation", 35],
    ["blur", 1.5],
  ]);
  expect(source.layers[0].blend).toBe("multiply");
  // Lasso region, cut it into an independent spatial object, then move that region.
  await imagePanel(page, "Select");
  await btn(page, "Draw lasso");
  box = (await page.locator("canvas").boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await draw(page, [
    [x - 42, y - 28],
    [x, y - 38],
    [x + 38, y - 20],
    [x + 42, y + 24],
    [x, y + 38],
    [x - 42, y + 24],
    [x - 42, y - 28],
  ]);
  await btn(page, "Image edit controls");
  await expect(
    page.getByRole("button", { name: "Separate selection", exact: true }),
  ).toBeEnabled();
  await btn(page, "Separate selection");
  await btn(page, "Close panel");
  await draw(page, [
    [x, y],
    [x + 35, y + 18],
  ]);
  await saved(page);
  doc = await backup(page);
  const images = doc.objects.filter((o: any) => o.image);
  expect(images).toHaveLength(2);
  const original = images.find((o: any) => o.name === "Poster"),
    region = images.find((o: any) => o.name.includes("selection"));
  expect(original.image.edit.holes.length).toBeGreaterThan(0);
  expect(region.image.edit.clip.length).toBeGreaterThan(2);
  expect(region.position).not.toEqual(original.position);
  await page.screenshot({ path: "test-results/image-editor-final.png" });
  // Every edit and separated region survives restart byte-for-byte.
  await page.reload();
  await saved(page);
  expect(await backup(page)).toEqual(doc);
  expect(errors).toEqual([]);
});

test("image editor remains thumb-usable at 320px and landscape", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await saved(page);
  await page
    .locator("input[accept='.png,.jpg,.jpeg']")
    .setInputFiles({
      name: "Touch.png",
      mimeType: "image/png",
      buffer: await art(page),
    });
  await saved(page);
  await imagePanel(page, "Adjust");
  const controls = page.locator(
    ".image-tabs button,.adjustment-add button,.inspector .action,.inspector .icon-button",
  );
  const count = await controls.count();
  for (let i = 0; i < count; i++) {
    const b = await controls.nth(i).boundingBox();
    if (b && (await controls.nth(i).isVisible())) {
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(b.width).toBeGreaterThanOrEqual(44);
    }
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.setViewportSize({ width: 640, height: 320 });
  await expect(page.getByRole("tab", { name: "Adjust" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    640,
  );
});
