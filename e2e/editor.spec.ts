import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("mobile viewport painting, undo, layers, import, persistence and export", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator("footer")).toContainText("Saved locally");
  await expect(page.getByRole("alert")).toHaveCount(0);
  const canvas = page.locator("canvas");
  const bounds = await canvas.boundingBox();
  if (!bounds) throw Error("Missing canvas");
  const x = bounds.x + bounds.width / 2,
    y = bounds.y + bounds.height / 2;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: x - 12, y }],
  });
  for (let i = 1; i <= 8; i++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x - 12 + (30 * i) / 8, y: y + (12 * i) / 8 }],
    });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(
    page.getByRole("button", { name: "Undo", exact: true }),
  ).toBeEnabled();
  async function project() {
    await page.getByRole("button", { name: "Project", exact: true }).click();
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save project file" }).click();
    const d = await dl;
    const p = await d.path();
    if (!p) throw Error("No file");
    const value = JSON.parse(await readFile(p, "utf8"));
    await page.getByRole("button", { name: "Close panel" }).click();
    return value;
  }
  const p = await project();
  expect(p.objects[0].layers[0].dabs.length).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect((await project()).objects[0].layers[0].dabs).toHaveLength(0);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  expect((await project()).objects[0].layers[0].dabs.length).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Layers", exact: true }).click();
  await page.getByRole("button", { name: "Add paint layer" }).click();
  await page.getByRole("button", { name: "View", exact: true }).click();
  await page.getByRole("button", { name: "Rotate →" }).click();
  await page.getByRole("button", { name: "Shape", exact: true }).click();
  await page.getByRole("button", { name: "bowl", exact: true }).click();
  await page.getByRole("button", { name: "Inside", exact: true }).click();
  await page.getByText("Temporary cutaway").click();
  await page.locator("input[type=file]").setInputFiles({
    name: "triangle.obj",
    mimeType: "text/plain",
    buffer: Buffer.from(
      "o Triangle\nv 0 0 0\nv 1 0 0\nv 0 1 0\nvt 0 0\nvt 1 0\nvt 0 1\nf 1/1 2/2 3/3\n",
    ),
  });
  await expect(
    page.getByRole("button", { name: "Triangle", exact: true }),
  ).toBeVisible();
  await expect(page.locator("footer")).toContainText("Saved locally");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await page.context().setOffline(true);
  await page.reload();
  await expect(page.locator("footer")).toContainText("Saved locally");
  const recovered = await project();
  await page.context().setOffline(false);
  expect(recovered.objects).toHaveLength(3);
  expect(recovered.objects[0].layers).toHaveLength(2);
  expect(recovered.objects[0].layers[0].dabs.length).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Project", exact: true }).click();
  const glb = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export GLB" }).click();
  const file = await glb;
  const path = await file.path();
  expect((await readFile(path!)).readUInt32LE(0)).toBe(0x46546c67);
  expect(errors).toEqual([]);
  await page.getByRole("button", { name: "Close panel" }).click();
  await page.screenshot({ path: "test-results/mobile-editor.png" });
});
