import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
async function saved(p: Page) {
  await expect(p.locator(".sr-only")).toHaveText("Saved locally");
  await expect(p.locator(".brand-launch")).toHaveCount(0);
}
async function btn(p: Page, name: string) {
  await p.getByRole("button", { name, exact: true }).click();
}
async function backup(p: Page) {
  await btn(p, "Project library");
  await btn(p, "Export current artwork");
  const event = p.waitForEvent("download");
  await btn(p, "Export editable backup");
  const path = await (await event).path();
  const doc = JSON.parse(await readFile(path!, "utf8"));
  await expect(p.locator(".busy-overlay")).toHaveCount(0);
  await btn(p, "Back to editor");
  return doc;
}
async function draw(p: Page, points: number[][]) {
  const cdp = await p.context().newCDPSession(p);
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
    type: "touchEnd",
    touchPoints: [],
  });
  await cdp.detach();
}
async function image(p: Page, mime: string) {
  return Buffer.from(
    await p.evaluate((m) => {
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 96;
      const ctx = c.getContext("2d")!;
      const g = ctx.createLinearGradient(0, 0, 128, 96);
      g.addColorStop(0, "#293e7d");
      g.addColorStop(1, "#e8c672");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 96);
      ctx.fillStyle = "#e9b18f";
      ctx.beginPath();
      ctx.arc(64, 48, 25, 0, Math.PI * 2);
      ctx.fill();
      return c.toDataURL(m).split(",")[1];
    }, mime),
    "base64",
  );
}
test("editable strokes, spatial ink, image planes, relief and camera journey survive reload", async ({
  page,
}) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await saved(page);
  const b = (await page.locator("canvas").boundingBox())!;
  const x = b.x + b.width / 2,
    y = b.y + b.height / 2;
  await draw(page, [
    [x - 40, y],
    [x - 20, y],
    [x, y],
    [x + 20, y],
  ]);
  await saved(page);
  await draw(page, [
    [x - 40, y + 45],
    [x - 20, y + 45],
    [x, y + 45],
  ]);
  await saved(page);
  const before = await backup(page),
    marks = before.objects[0].layers[0].dabs,
    first = marks[0].strokeId;
  expect(first).toBeTruthy();
  expect(new Set(marks.map((d: any) => d.strokeId)).size).toBe(2);
  await btn(page, "More drawing tools");
  await btn(page, "Select strokes");
  await draw(page, [
    [x - 20, y],
    [x - 20, y - 25],
    [x - 20, y - 35],
  ]);
  await saved(page);
  const moved = await backup(page),
    after = moved.objects[0].layers[0].dabs;
  expect(after.filter((d: any) => d.strokeId === first)).not.toEqual(
    marks.filter((d: any) => d.strokeId === first),
  );
  expect(after.filter((d: any) => d.strokeId !== first)).toEqual(
    marks.filter((d: any) => d.strokeId !== first),
  );
  await btn(page, "Undo");
  await saved(page);
  expect((await backup(page)).objects[0].layers[0].dabs).toEqual(marks);
  await btn(page, "Redo");
  await saved(page);
  await btn(page, "More drawing tools");
  await btn(page, "3D ink");
  await btn(page, "Draw 3D ink");
  await draw(page, [
    [x - 45, y - 70],
    [x - 25, y - 85],
    [x, y - 65],
    [x + 25, y - 45],
    [x + 45, y - 65],
  ]);
  await saved(page);
  let doc = await backup(page);
  let ink = doc.objects.find((o: any) => o.name === "3D ink");
  expect(ink.ink.points.length).toBeGreaterThan(3);
  const zs = ink.ink.points.map((p: number[]) => p[2]);
  expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(0.1);
  await btn(page, "More drawing tools");
  await btn(page, "3D ink");
  await btn(page, "Place 3D path points");
  await page.touchscreen.tap(x - 30, y + 10);
  await btn(page, "Increase point depth");
  await page.touchscreen.tap(x, y - 20);
  await btn(page, "Decrease point depth");
  await btn(page, "Decrease point depth");
  await page.touchscreen.tap(x + 30, y + 10);
  await page.screenshot({ path: "test-results/spatial-path.png" });
  await btn(page, "Finish path");
  await saved(page);
  doc = await backup(page);
  expect(doc.objects.filter((o: any) => o.ink)).toHaveLength(2);
  expect(doc.objects.filter((o: any) => o.ink)[1].ink.points).toHaveLength(3);
  await btn(page, "Brush");
  await btn(page, "New spatial canvas");
  await btn(page, "Import PNG / JPG");
  await page.locator("input[accept='.png,.jpg,.jpeg']").setInputFiles({
    name: "Artwork.png",
    mimeType: "image/png",
    buffer: await image(page, "image/png"),
  });
  await saved(page);
  await expect(page.locator(".busy-overlay")).toHaveCount(0);
  doc = await backup(page);
  const imported = doc.objects.find((o: any) => o.name === "Artwork");
  expect(imported.image.width).toBe(128);
  expect(imported.image.height).toBe(96);
  expect(imported.scale[0] / imported.scale[1]).toBeCloseTo(128 / 96);
  await page.screenshot({ path: "test-results/spatial-import.png" });
  await btn(page, "Objects");
  await btn(page, "Create 3D relief");
  await saved(page);
  await expect(page.locator(".busy-overlay")).toHaveCount(0);
  doc = await backup(page);
  const relief = doc.objects.find((o: any) => o.name === "Artwork relief");
  expect(relief.shape).toBe("mesh");
  expect(relief.geometry.indices.length).toBeGreaterThan(1000);
  expect(doc.objects.find((o: any) => o.name === "Artwork").visible).toBe(
    false,
  );
  expect(relief.image.data).toBe(imported.image.data);
  await btn(page, "View");
  await btn(page, "View controls");
  await btn(page, "Camera journey");
  await btn(page, "Save current view");
  await saved(page);
  await btn(page, "Close panel");
  await draw(page, [
    [x, y],
    [x + 25, y + 10],
    [x + 65, y + 20],
  ]);
  await btn(page, "View controls");
  await btn(page, "Camera journey");
  await btn(page, "Save current view");
  await saved(page);
  await btn(page, "Play journey");
  await expect(
    page.getByRole("button", { name: "Stop journey" }),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/spatial-journey.png" });
  await expect(page.getByRole("button", { name: "Stop journey" })).toHaveCount(
    0,
    { timeout: 10000 },
  );
  doc = await backup(page);
  expect(doc.bookmarks).toHaveLength(2);
  expect(doc.bookmarks[0].theta).not.toBe(doc.bookmarks[1].theta);
  await page.reload();
  await saved(page);
  expect(await backup(page)).toEqual(doc);
  await page.locator("input[accept='.png,.jpg,.jpeg']").setInputFiles({
    name: "Photo.jpg",
    mimeType: "image/jpeg",
    buffer: await image(page, "image/jpeg"),
  });
  await saved(page);
  await expect(page.locator(".busy-overlay")).toHaveCount(0);
  expect(
    (await backup(page)).objects
      .find((o: any) => o.name === "Photo")
      .image.data.startsWith("data:image/jpeg"),
  ).toBe(true);
  expect(errors).toEqual([]);
});
