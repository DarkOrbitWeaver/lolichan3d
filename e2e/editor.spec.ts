import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
async function saved(page: Page) {
  await expect(page.locator(".sr-only")).toHaveText("Saved locally");
}
async function gallery(page: Page) {
  await page
    .getByRole("button", { name: "Project library", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Project library" }),
  ).toBeVisible();
}
async function closeGallery(page: Page) {
  await page
    .getByRole("button", { name: "Back to editor", exact: true })
    .click();
}
async function backup(page: Page) {
  await gallery(page);
  const event = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export editable backup" }).click();
  const dl = await event;
  const p = await dl.path();
  if (!p) throw Error("No backup");
  const bytes = await readFile(p);
  await expect(page.locator(".busy-overlay")).toHaveCount(0);
  await closeGallery(page);
  return { doc: JSON.parse(bytes.toString("utf8")), bytes };
}
async function draw(page: Page, points: [number, number][]) {
  const cdp = await page.context().newCDPSession(page);
  const [x, y] = points[0];
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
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
async function center(page: Page) {
  const b = await page.locator("canvas").boundingBox();
  if (!b) throw Error("No canvas");
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
test("spatial sketch, precision tools, layers, project library, offline recovery and model export", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => {
    errors.push("Unexpected browser dialog");
    void d.dismiss();
  });
  await page.goto("/");
  await saved(page);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.locator(".context-hint")).toHaveText(
    "Draw freely on your canvas",
  );
  const { x, y } = await center(page);
  await draw(
    page,
    Array.from(
      { length: 20 },
      (_, i) => [x - 55 + i * 5, y + Math.sin(i / 3) * 26] as [number, number],
    ),
  );
  const first = await backup(page);
  expect(first.doc.objects[0].shape).toBe("sketch");
  expect(first.doc.objects[0].layers[0].dabs.length).toBeGreaterThan(10);
  await page
    .getByRole("button", { name: "Straight line", exact: true })
    .click();
  await page.touchscreen.tap(x - 50, y + 45);
  await expect(page.locator(".draw-guide")).toBeVisible();
  await page.touchscreen.tap(x + 50, y + 45);
  await saved(page);
  const second = await backup(page);
  expect(second.doc.objects[0].layers[0].dabs.length).toBeGreaterThan(
    first.doc.objects[0].layers[0].dabs.length,
  );
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect((await backup(page)).doc.objects[0].layers[0].dabs.length).toBe(
    first.doc.objects[0].layers[0].dabs.length,
  );
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await saved(page);
  await page.getByRole("button", { name: "Ellipse", exact: true }).click();
  await draw(page, [
    [x - 42, y - 65],
    [x + 42, y - 20],
  ]);
  await saved(page);
  await page.getByRole("button", { name: "Layers", exact: true }).click();
  await page.getByRole("button", { name: "Add paint layer" }).click();
  await page.getByRole("button", { name: "Close panel" }).click();
  await page.getByRole("button", { name: "Brush", exact: true }).click();
  await page.getByRole("button", { name: "Focus mode", exact: true }).click();
  await expect(page.locator(".editor-header")).toHaveCount(0);
  await expect(page.locator(".mode-dock")).toHaveCount(0);
  await page.screenshot({ path: "test-results/spatial-focus.png" });
  await page
    .getByRole("button", { name: "Exit focus mode", exact: true })
    .click();
  await page.screenshot({ path: "test-results/spatial-editor.png" });
  await page.getByRole("button", { name: "New spatial canvas" }).click();
  await page.getByRole("button", { name: "Add canvas behind" }).click();
  await saved(page);
  await page.getByRole("button", { name: "View", exact: true }).click();
  await draw(page, [
    [x, y],
    [x + 45, y + 10],
    [x + 80, y + 22],
  ]);
  await page.getByRole("button", { name: "Sketch", exact: true }).click();
  const sketch = await backup(page);
  expect(sketch.doc.objects).toHaveLength(2);
  expect(sketch.doc.objects[0].layers).toHaveLength(2);
  expect(sketch.doc.objects[1].position).not.toEqual(
    sketch.doc.objects[0].position,
  );
  await gallery(page);
  await expect(page.locator(".project-preview").first()).toBeVisible();
  await page.screenshot({ path: "test-results/project-library.png" });
  await page
    .getByRole("button", { name: /3D object Paint and shape models/ })
    .click();
  await saved(page);
  const sphere = await backup(page);
  expect(sphere.doc.objects[0].shape).toBe("sphere");
  const c = await center(page);
  await page.getByRole("button", { name: "Brush", exact: true }).click();
  await draw(page, [
    [c.x - 10, c.y],
    [c.x + 20, c.y + 15],
  ]);
  await saved(page);
  await page.getByRole("button", { name: "Shape", exact: true }).click();
  for (const [button, field] of [
    ["Move object", "position"],
    ["Rotate object", "rotation"],
    ["Scale object", "scale"],
  ] as const) {
    const before = (await backup(page)).doc.objects[0][field];
    await page.getByRole("button", { name: button, exact: true }).click();
    await draw(page, [
      [c.x, c.y],
      [c.x + 25, c.y - 15],
      [c.x + 40, c.y - 24],
    ]);
    await saved(page);
    const after = (await backup(page)).doc.objects[0][field];
    expect(after).not.toEqual(before);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await saved(page);
    expect((await backup(page)).doc.objects[0][field]).toEqual(before);
  }
  await page.getByRole("button", { name: "Add object", exact: true }).click();
  await page.getByRole("button", { name: "Hollow bowl", exact: true }).click();
  await saved(page);
  await page.getByRole("button", { name: "Inside", exact: true }).click();
  await page.getByRole("button", { name: "Cutaway settings" }).click();
  await page.getByRole("checkbox", { name: /Temporary cutaway/ }).check();
  await page.getByRole("button", { name: "Close panel" }).click();
  await page.locator("input[accept='.glb,.obj']").setInputFiles({
    name: "triangle.obj",
    mimeType: "text/plain",
    buffer: Buffer.from(
      "o Triangle\nv 0 0 0\nv 1 0 0\nv 0 1 0\nvt 0 0\nvt 1 0\nvt 0 1\nf 1/1 2/2 3/3\n",
    ),
  });
  await expect(
    page.getByRole("button", { name: /Triangle mesh/ }),
  ).toBeVisible();
  await saved(page);
  const modelDoc = await backup(page);
  expect(modelDoc.doc.objects).toHaveLength(3);
  expect(modelDoc.doc.objects[0].layers[0].dabs.length).toBeGreaterThan(0);
  await gallery(page);
  await expect(
    page.getByRole("button", { name: /Untitled sketch/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Untitled model/ }),
  ).toBeVisible();
  const glb = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export 3D model" }).click();
  expect((await readFile((await (await glb).path())!)).readUInt32LE(0)).toBe(
    0x46546c67,
  );
  await expect(page.locator(".busy-overlay")).toHaveCount(0);
  const png = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save an image" }).click();
  expect(
    (await readFile((await (await png).path())!)).subarray(1, 4).toString(),
  ).toBe("PNG");
  await expect(page.locator(".busy-overlay")).toHaveCount(0);
  await closeGallery(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await page.context().setOffline(true);
  await page.reload();
  await saved(page);
  expect((await backup(page)).doc.objects).toHaveLength(3);
  await page.context().setOffline(false);
  await gallery(page);
  await page.getByRole("button", { name: /Untitled sketch/ }).click();
  await saved(page);
  expect((await backup(page)).doc.objects).toHaveLength(2);
  await page.locator("input[accept='.loli3d']").setInputFiles({
    name: "copy.loli3d",
    mimeType: "application/json",
    buffer: sketch.bytes,
  });
  await saved(page);
  await gallery(page);
  await expect(page.locator(".project-card")).toHaveCount(3);
  await closeGallery(page);
  expect(errors).toEqual([]);
});
test("legacy single workspace migrates without discarding marks", async ({
  page,
}) => {
  await page.goto("/");
  await saved(page);
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const r = indexedDB.deleteDatabase("lolichan3d");
      r.onsuccess = () => resolve();
      r.onerror = () => reject(r.error);
    });
    await new Promise<void>((resolve, reject) => {
      const r = indexedDB.open("lolichan3d", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("projects");
      r.onsuccess = () => {
        const db = r.result;
        const tx = db.transaction("projects", "readwrite");
        tx.objectStore("projects").put(
          {
            version: 1,
            name: "Legacy artwork",
            objects: [
              {
                id: "old-object",
                name: "Sphere",
                shape: "sphere",
                position: [0, 0, 0],
                rotation: [0, 0, 0],
                scale: [1, 1, 1],
                color: "#92a7c7",
                visible: true,
                layers: [
                  {
                    id: "old-layer",
                    name: "Ink",
                    visible: true,
                    opacity: 1,
                    locked: false,
                    dabs: [
                      {
                        u: 0.5,
                        v: 0.5,
                        size: 0.03,
                        color: "#cc6633",
                        opacity: 1,
                        erase: false,
                      },
                    ],
                  },
                ],
              },
            ],
          },
          "active",
        );
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
      r.onerror = () => reject(r.error);
    });
  });
  await page.reload();
  await saved(page);
  const migrated = await backup(page);
  expect(migrated.doc.name).toBe("Legacy artwork");
  expect(migrated.doc.objects[0].layers[0].dabs).toHaveLength(1);
  await gallery(page);
  await expect(
    page.getByRole("button", { name: /Legacy artwork/ }),
  ).toBeVisible();
  await closeGallery(page);
});

test("compact viewport, color picker and economy preference", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await saved(page);
  await page
    .getByRole("button", { name: "Brush settings", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Show custom color", exact: true })
    .click();
  await page.getByRole("button", { name: "Increase Red", exact: true }).click();
  await page.getByRole("button", { name: "Close panel", exact: true }).click();
  await page
    .getByRole("button", { name: "Workspace preferences", exact: true })
    .click();
  await page.getByRole("checkbox", { name: /Economy rendering/ }).check();
  await page.getByRole("checkbox", { name: /Assisted touch/ }).check();
  await page.getByRole("button", { name: "Close panel", exact: true }).click();
  await expect(page.locator(".studio")).toHaveClass(/assisted/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.screenshot({ path: "test-results/small-screen.png" });
  await page.reload();
  await saved(page);
  await expect(page.locator(".studio")).toHaveClass(/assisted/);
});
