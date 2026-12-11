import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
async function saved(page: Page) {
  await expect(page.locator(".sr-only")).toHaveText("Saved locally");
  await expect(page.locator(".brand-launch")).toHaveCount(0);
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
  await page.getByRole("button", { name: "Export current artwork" }).click();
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
  await expect(page.locator(".context-hint")).toHaveCount(0);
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
  await page
    .getByRole("button", { name: "More drawing tools", exact: true })
    .click();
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
  await page.getByRole("button", { name: "New project", exact: true }).click();
  await page
    .getByRole("button", { name: /3D object Paint and shape models/ })
    .click();
  await saved(page);
  const sphere = await backup(page);
  expect(sphere.doc.objects[0].shape).toBe("sphere");
  const c = await center(page);
  if (
    (await page
      .getByRole("button", { name: "Brush", exact: true })
      .getAttribute("aria-pressed")) !== "true"
  )
    await page.getByRole("button", { name: "Brush", exact: true }).click();
  await draw(page, [
    [c.x - 10, c.y],
    [c.x + 20, c.y + 15],
  ]);
  await saved(page);
  await page.getByRole("button", { name: "Model", exact: true }).click();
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
  await page.getByRole("button", { name: "Paint", exact: true }).click();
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
  await page.getByRole("button", { name: "Export current artwork" }).click();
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
    .getByRole("button", { name: "Workspace profile", exact: true })
    .click();
  await page.getByRole("button", { name: "Assisted", exact: true }).click();
  await page
    .getByRole("button", { name: "Workspace profile", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Workspace preferences", exact: true })
    .click();
  await page.getByRole("checkbox", { name: /Economy rendering/ }).check();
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

async function corrupt(page: Page, all: boolean) {
  await page.evaluate(async (all) => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("lolichan3d", 4);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result,
          t = db.transaction("revisions", "readwrite"),
          s = t.objectStore("revisions"),
          r = s.getAll();
        r.onsuccess = () => {
          const records = r.result.sort((a, b) => b.number - a.number);
          for (const row of all ? records : records.slice(0, 1))
            s.put({ ...row, json: row.json + "broken" });
        };
        t.oncomplete = () => {
          db.close();
          resolve();
        };
        t.onerror = () => {
          db.close();
          reject(t.error);
        };
      };
    });
  }, all);
}
test("checkpoint fallback, recovery copy and corruption gate", async ({
  page,
}) => {
  await page.goto("/");
  await saved(page);
  const { x, y } = await center(page);
  await draw(page, [
    [x - 15, y],
    [x + 15, y + 8],
  ]);
  await saved(page);
  const older = (await backup(page)).doc;
  await draw(page, [
    [x - 15, y + 24],
    [x + 15, y + 30],
  ]);
  await saved(page);
  const newer = (await backup(page)).doc;
  expect(newer.objects[0].layers[0].dabs.length).toBeGreaterThan(
    older.objects[0].layers[0].dabs.length,
  );
  await corrupt(page, false);
  await page.reload();
  await saved(page);
  expect((await backup(page)).doc).toEqual(older);
  await gallery(page);
  await page.getByRole("button", { name: "Current project actions" }).click();
  await page.getByRole("button", { name: "Version history" }).click();
  const copies = page.locator(".version-row button:enabled");
  await expect(copies.first()).toBeEnabled();
  await copies.first().click();
  await saved(page);
  expect((await backup(page)).doc.objects).toEqual(older.objects);
  await corrupt(page, true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Artwork recovery needed" }),
  ).toBeVisible();
  await expect(page.locator(".editor-surface")).toHaveAttribute("inert", "");
  await page.locator("input[accept='.loli3d']").setInputFiles({
    name: "recovery.loli3d",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(older)),
  });
  await saved(page);
  await expect(
    page.getByRole("heading", { name: "Artwork recovery needed" }),
  ).toHaveCount(0);
  expect((await backup(page)).doc).toEqual(older);
});
test("profile switching and temporary navigation retain selected layer and tool", async ({
  page,
}) => {
  await page.goto("/");
  await saved(page);
  await page.getByRole("button", { name: "Layers", exact: true }).click();
  await page.getByRole("button", { name: "Add paint layer" }).click();
  await page.getByRole("button", { name: "Close panel" }).click();
  await page
    .getByRole("button", { name: "Straight line", exact: true })
    .click();
  await page.getByRole("button", { name: "Navigation", exact: true }).click();
  await page.getByRole("button", { name: "Navigation", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Straight line", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  for (const profile of ["Assisted", "Precision", "Standard"]) {
    await page
      .getByRole("button", { name: "Workspace profile", exact: true })
      .click();
    await page.getByRole("button", { name: profile, exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Straight line", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  }
  const { x, y } = await center(page);
  await page.touchscreen.tap(x - 30, y);
  await page.touchscreen.tap(x + 30, y);
  await saved(page);
  const p = (await backup(page)).doc;
  expect(p.objects[0].layers[0].dabs).toHaveLength(0);
  expect(p.objects[0].layers[1].dabs.length).toBeGreaterThan(0);
});

test("live stroke draft is durable and cancelled gestures do not resurrect it", async ({
  page,
}) => {
  await page.goto("/");
  await saved(page);
  const { x, y } = await center(page);
  const cdp = await page.context().newCDPSession(page);
  const readDraft = () =>
    page.evaluate(
      async () =>
        new Promise<any>((resolve, reject) => {
          const r = indexedDB.open("lolichan3d", 4);
          r.onerror = () => reject(r.error);
          r.onsuccess = () => {
            const db = r.result;
            const q = db.transaction("drafts").objectStore("drafts").getAll();
            q.onsuccess = () => {
              db.close();
              resolve(q.result[0] ?? null);
            };
            q.onerror = () => reject(q.error);
          };
        }),
    );
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: x + 20, y: y + 10 }],
  });
  await expect.poll(async () => !!(await readDraft())).toBe(true);
  const draft = await readDraft();
  expect(draft.dabs.length).toBeGreaterThan(0);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchCancel",
    touchPoints: [],
  });
  await expect.poll(async () => await readDraft()).toBe(null);
  await cdp.detach();
  const original = (await backup(page)).doc;
  expect(original.objects[0].layers[0].dabs).toHaveLength(0);
  // Simulate process interruption by restoring the exact draft actually journaled above.
  await page.evaluate(
    async (draft) =>
      new Promise<void>((resolve, reject) => {
        const r = indexedDB.open("lolichan3d", 4);
        r.onsuccess = () => {
          const db = r.result,
            t = db.transaction(["projects", "drafts"], "readwrite"),
            q = t.objectStore("projects").get("active-id");
          q.onsuccess = () => t.objectStore("drafts").put(draft, q.result);
          t.oncomplete = () => {
            db.close();
            resolve();
          };
          t.onerror = () => reject(t.error);
        };
        r.onerror = () => reject(r.error);
      }),
    draft,
  );
  await page.reload();
  await expect(
    page.getByRole("dialog", { name: "Interrupted stroke" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Keep recovered stroke" }).click();
  await saved(page);
  expect((await backup(page)).doc.objects[0].layers[0].dabs).toEqual(
    draft.dabs,
  );
  await page.reload();
  await saved(page);
  await expect(
    page.getByRole("dialog", { name: "Interrupted stroke" }),
  ).toHaveCount(0);
});
test("failed checkpoint write leaves previous artwork and exposes retry", async ({
  page,
}) => {
  await page.goto("/");
  await saved(page);
  const original = (await backup(page)).doc;
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    const wrapped = function (
      this: IDBObjectStore,
      ...args: Parameters<IDBObjectStore["put"]>
    ) {
      if (this.name === "revisions")
        throw new DOMException("Test storage full", "QuotaExceededError");
      return original.apply(this, args);
    };
    IDBObjectStore.prototype.put = wrapped;
  });
  const { x, y } = await center(page);
  await draw(page, [
    [x - 10, y],
    [x + 10, y + 12],
  ]);
  await expect(
    page.getByText("Changes not saved", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("dialog", { name: "Interrupted stroke" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Discard interrupted stroke" })
    .click();
  await saved(page);
  expect((await backup(page)).doc).toEqual(original);
});

test("real launch assets, optional credits, support link and permanent dismissal", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Capture the real boot markup before the app executes, without adding a delay to production.
  await page.route(/\/assets\/index-[^/]+\.js$/, (route) => route.abort());
  await page.goto("/");
  const splash = page.locator(".brand-launch");
  await expect(splash).toBeVisible();
  await expect(splash.locator("img")).toHaveJSProperty("complete", true);
  expect(
    await splash
      .locator("img")
      .evaluate((image: HTMLImageElement) => image.naturalWidth),
  ).toBeGreaterThan(0);
  expect(
    await splash.evaluate((el) => getComputedStyle(el).backgroundImage),
  ).toContain("radial-gradient");
  await page.screenshot({ path: "test-results/release-launch.png" });
  await page.unroute(/\/assets\/index-[^/]+\.js$/);
  await page.reload();
  await saved(page);
  await expect(
    page.getByRole("complementary", { name: "About and support" }),
  ).toHaveCount(0);
  await gallery(page);
  await expect(
    page.getByRole("complementary", { name: "About and support" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Don't show again", exact: true })
    .click();
  await expect(
    page.getByRole("complementary", { name: "About and support" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "About Lolichan3D" }).click();
  await expect(
    page.getByRole("heading", { name: "Developer", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("DarkOrbitWeaver", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Contributors", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Moreno lkfat", { exact: true })).toBeVisible();
  await expect(page.getByText("Special thanks", { exact: true })).toBeVisible();
  const link = page.getByRole("link", { name: "Support on Ko-fi" });
  await expect(link).toHaveAttribute(
    "href",
    "https://ko-fi.com/darkorbitweaver",
  );
  await expect(link).toHaveAttribute("target", "_blank");
  // Exercise actual navigation; intercept the destination to avoid an external payment-site request.
  await page
    .context()
    .route("https://ko-fi.com/darkorbitweaver", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<title>Support link test</title>",
      }),
    );
  const popupPromise = page.waitForEvent("popup");
  await link.click();
  const popup = await popupPromise;
  await popup.waitForURL("https://ko-fi.com/darkorbitweaver");
  await popup.close();
  await page.screenshot({ path: "test-results/release-about.png" });
  await page.getByRole("button", { name: "Back to projects" }).click();
  await closeGallery(page);
  await page.reload();
  await saved(page);
  await gallery(page);
  await expect(
    page.getByRole("complementary", { name: "About and support" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "About Lolichan3D" }).click();
  await expect(page.getByText("Moreno lkfat", { exact: true })).toBeVisible();
  await closeGallery(page);
  expect(errors).toEqual([]);
});

test("extended finger drawing, rotation, malformed backup rejection and independent recovery", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto("/");
  await saved(page);
  const c = await center(page);
  for (let n = 0; n < 18; n++) {
    await draw(
      page,
      Array.from(
        { length: 18 },
        (_, i) =>
          [c.x - 34 + i * 4, c.y - 48 + n * 5 + Math.sin(i / 2 + n) * 7] as [
            number,
            number,
          ],
      ),
    );
    await saved(page);
  }
  const original = await backup(page);
  expect(original.doc.objects[0].layers[0].dabs.length).toBeGreaterThan(200);
  await page.setViewportSize({ width: 640, height: 360 });
  await saved(page);
  await expect(
    page.getByRole("button", { name: "Project library", exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    640,
  );
  await page.setViewportSize({ width: 320, height: 640 });
  await saved(page);
  expect((await backup(page)).doc).toEqual(original.doc);
  await page
    .locator("input[accept='.loli3d']")
    .setInputFiles({
      name: "broken.loli3d",
      mimeType: "application/json",
      buffer: Buffer.from("{broken"),
    });
  await expect(page.locator(".toast")).toBeVisible();
  await expect(page.locator(".busy-overlay")).toHaveCount(0);
  expect((await backup(page)).doc).toEqual(original.doc);
  await page.reload();
  await saved(page);
  expect((await backup(page)).doc).toEqual(original.doc);
  await page
    .locator("input[accept='.loli3d']")
    .setInputFiles({
      name: "restored.loli3d",
      mimeType: "application/json",
      buffer: original.bytes,
    });
  await saved(page);
  expect((await backup(page)).doc).toEqual(original.doc);
  await gallery(page);
  await expect(page.locator(".project-card")).toHaveCount(2);
  await closeGallery(page);
});
