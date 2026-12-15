import assert from "node:assert/strict";
import {
  openBrowser,
  home,
  folder,
  monitor,
  decodeImages,
  timeout,
} from "./browser.mjs";

const browser = await openBrowser();
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(timeout);
  const { errors } = monitor(page);
  for (const [hour, minute, expected] of [
    [7, 59, "dark"],
    [8, 0, "light"],
    [19, 59, "light"],
    [20, 0, "dark"],
    [0, 0, "dark"],
  ]) {
    await page.clock.setFixedTime(new Date(2026, 9, 30, hour, minute));
    await page.goto(home);
    await page.locator(".hero-portrait img").waitFor();
    assert.equal(
      await page.locator("html").getAttribute("data-theme"),
      expected,
    );
    await page.getByRole("button", { name: "切换明暗主题" }).click();
    assert.equal(
      await page.locator("html").getAttribute("data-theme"),
      expected === "dark" ? "light" : "dark",
    );
    await page.reload();
    await page.locator(".hero-portrait img").waitFor();
    assert.equal(
      await page.locator("html").getAttribute("data-theme"),
      expected,
    );
  }
  await decodeImages(page);
  const logos = page.locator(".school-seal");
  assert.equal(await logos.count(), 6);
  for (const mark of await logos.all()) {
    assert.match(await mark.getAttribute("href"), /^https:\/\//);
    assert.ok(await mark.getAttribute("aria-label"));
    assert.ok(
      await mark.locator("img").evaluate((img) => img.naturalWidth > 0),
    );
  }
  assert.equal(await page.locator(".tricks button").count(), 4);
  assert.equal(await page.locator("canvas.ready").count(), 0);
  for (const [i, name] of ["wave", "heart", "bow"].entries()) {
    await page.locator(".tricks button").nth(i).click();
    const pose = page.locator(".robot-tap img");
    await pose.evaluate((i) => i.decode());
    assert.equal(
      await pose.getAttribute("src"),
      "/images/xq/dark-" + name + ".webp",
    );
  }
  await page.getByRole("button", { name: "开启动画" }).click();
  await page.locator("canvas.ready").waitFor();
  await page.mouse.move(171, 372, { steps: 8 });
  await page.waitForTimeout(490);
  await page.screenshot({ path: folder + "/point-left.png" });
  await page.mouse.move(1250, 214, { steps: 12 });
  await page.waitForTimeout(480);
  await page.screenshot({ path: folder + "/point-right.png" });
  const body = page.locator(".robot-tap");
  await body.focus();
  await page.keyboard.press("ArrowLeft");
  assert.ok(await page.getByRole("button", { name: "恢复正面" }).isVisible());
  await page.keyboard.press("Home");
  assert.equal(await page.getByRole("button", { name: "恢复正面" }).count(), 0);
  const box = await body.boundingBox();
  const cx = box.x + box.width / 2,
    cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 125, cy, { steps: 8 });
  await page.mouse.up();
  await page.getByRole("button", { name: "恢复正面" }).click();
  await page.getByRole("button", { name: "比心", exact: true }).click();
  await page.waitForTimeout(910);
  await page.screenshot({ path: folder + "/heart.png" });
  await page.getByRole("button", { name: "暂停动画" }).click();
  assert.equal(await page.locator("canvas.ready").count(), 0);
  await page.getByRole("button", { name: "开启动画" }).click();
  await page.locator("canvas.ready").waitFor();
  assert.deepEqual(errors, []);

  const touch = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  touch.setDefaultTimeout(Math.max(14000, timeout));
  const touchLog = monitor(touch);
  await touch.goto(home);
  await touch.locator("canvas.ready").waitFor();
  await touch.touchscreen.tap(35, 494);
  await touch.waitForTimeout(450);
  await touch.screenshot({ path: folder + "/touch-left.png" });
  await touch.touchscreen.tap(366, 512);
  await touch.waitForTimeout(450);
  await touch.screenshot({ path: folder + "/touch-right.png" });
  await touch.locator(".tricks button").nth(1).tap();
  await touch.waitForTimeout(870);
  await touch.screenshot({ path: folder + "/touch-heart.png" });
  assert.deepEqual(touchLog.errors, []);

  const fallback = await browser.newPage();
  fallback.setDefaultTimeout(timeout);
  const log = monitor(fallback);
  await fallback.addInitScript(() => {
    Object.defineProperty(
      HTMLCanvasElement.prototype,
      "transferControlToOffscreen",
      { value: undefined },
    );
    const context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, options) {
      return type === "webgl2" ? null : context.call(this, type, options);
    };
  });
  await fallback.goto(home);
  await fallback.waitForFunction(
    () => document.querySelectorAll(".tricks button").length === 3,
  );
  await fallback.locator(".tricks button").first().click();
  assert.match(
    await fallback.locator(".robot-tap img").getAttribute("src"),
    /wave.webp/,
  );
  assert.deepEqual(log.errors, []);

  // The project viewer should not download the renderer off screen.
  const direct = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  direct.setDefaultTimeout(timeout);
  const directLog = monitor(direct);
  const renderers = [];
  direct.on("request", (r) => {
    if (/\/(worker|stage|three-core)-[^/]+\.js$/.test(r.url()))
      renderers.push(r.url());
  });
  await direct.goto(new URL("#project-tracking", home).href, {
    waitUntil: "networkidle",
  });
  assert.equal(
    await direct.locator(".poster img").getAttribute("src"),
    "/images/tracking.webp",
  );
  assert.deepEqual(renderers, []);
  assert.equal(await direct.locator("canvas.ready").count(), 0);
  await direct.locator("header .brand").click();
  await direct.locator("canvas.ready").waitFor();
  assert.deepEqual(directLog.errors, []);
  console.log(
    "PASS · time boundaries, reset, 6 linked marks, portrait, motion preference, WebGL fallback, pointer, keyboard, drag, pause/resume, touch and deferred rendering",
  );
} finally {
  await browser.close();
}
