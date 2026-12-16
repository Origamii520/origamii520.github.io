import assert from "node:assert/strict";
import { openBrowser, home, isWebkit, monitor, timeout } from "./browser.mjs";

// Inspect the real frame messages without adding a debug API to the portfolio.
async function prepare(page) {
  const log = monitor(page);
  page.setDefaultTimeout(Math.max(timeout, 18000));
  await page.addInitScript(() => {
    const send = Worker.prototype.postMessage;
    window.framesSent = 0;
    window.stages = 0;
    Worker.prototype.postMessage = function (message, ...args) {
      if (message.kind === "init" && message.canvas) window.stages++;
      if (message.kind === "frame" && message.frame) {
        window.lastPose = { ...message.frame };
        window.framesSent++;
      }
      return send.call(this, message, ...args);
    };
  });
  await page.goto(home, { waitUntil: "domcontentloaded" });
  await page.locator(".robot-tap canvas.ready").waitFor();
  await page.evaluate(async () => {
    await document.fonts.ready;
    window.firstCanvas = document.querySelector(".robot-tap canvas");
  });
  return log;
}
const tap = (p) => p.locator(".robot-tap");
const centre = async (p) =>
  tap(p).evaluate((el) => {
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2,
      y = r.top + r.height / 2;
    return {
      x,
      y,
      w: r.width,
      h: r.height,
      reachable: document.elementFromPoint(x, y) === el,
    };
  });
const waitFrames = (page) =>
  page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      ),
  );
async function scroll(page, to) {
  await page.evaluate((v) => {
    if (typeof v === "string")
      document.getElementById(v).scrollIntoView({ behavior: "instant" });
    else window.scrollTo({ top: v, behavior: "instant" });
  }, to);
  await waitFrames(page);
  // The reversible path interpolates between sparse scroll samples. Compare
  // the two settled poses at the same scroll offset, even on a slow frame.
  await tap(page).evaluate(async (el) => {
    let last = el.style.transform,
      stable = 0;
    const start = performance.now();
    while (stable < 3) {
      await new Promise(requestAnimationFrame);
      const next = el.style.transform;
      stable = last === next ? stable + 1 : 0;
      last = next;
      if (performance.now() - start > 1100) throw Error("XQ did not settle");
    }
  });
  return centre(page);
}
async function drag(page, endX, endY) {
  const start = await centre(page);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(endX, endY, { steps: 12 });
  await page.mouse.up();
}
async function continuity(page) {
  assert.ok(
    await page.evaluate(
      () =>
        window.firstCanvas ===
          document.querySelector(".robot-tap canvas.ready") &&
        window.stages <= 1,
    ),
  );
}
const browser = await openBrowser();
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const log = await prepare(page);
  const live = await page.evaluate(() => !!window.lastPose);
  const original = await centre(page);
  const toolbar = page.locator(".tricks");
  const before = await toolbar.boundingBox();
  const reset = toolbar.locator(".xq-reset");
  await drag(page, original.x + 190, original.y);
  assert.equal(await reset.count(), 1);
  assert.deepEqual(await toolbar.boundingBox(), before);
  if (live)
    await page.waitForFunction(() => Math.abs(window.lastPose.turn) > 1.4);
  await reset.waitFor({ state: "detached", timeout: 3400 });
  if (live) await page.waitForFunction(() => window.lastPose.turn === 0);
  await page.mouse.move(112, 353);
  if (live)
    await page.waitForFunction(
      () => window.lastPose.gazeX < -0.9 && window.lastPose.left > 0.8,
    );
  await drag(page, original.x - 165, original.y);
  await page.locator("[data-trick=heart]").click();
  if (live)
    await page.waitForFunction(
      () =>
        window.lastPose.action === "heart" && window.lastPose.progress > 0.23,
    );
  await page.mouse.move(1382, 199);
  if (live)
    await page.waitForFunction(
      () =>
        window.lastPose.action === null &&
        window.lastPose.right > 0.85 &&
        window.lastPose.turn === 0,
    );
  await page.locator("[data-trick=wave]").click();
  await page.locator("[data-trick=bow]").click();
  await page.locator("[data-trick=bow][aria-pressed=true]").waitFor();
  await page
    .locator("[data-trick=bow][aria-pressed=false]")
    .waitFor({ timeout: 5500 });
  assert.equal(await reset.count(), 0);
  console.log(
    "PASS · auto-return, tracking after rotation and gestures, stable controls",
  );
  const half = await scroll(page, 275);
  assert.ok(half.x > original.x && half.h < original.h);
  await scroll(page, 400);
  const reverse = await scroll(page, 275);
  assert.ok(
    Math.abs(half.x - reverse.x) < 1 &&
      Math.abs(half.y - reverse.y) < 1 &&
      Math.abs(half.h - reverse.h) < 1,
  );
  for (const id of [
    "experience",
    "robonix",
    "projects",
    "contributions",
    "research",
    "about",
    "contact",
  ]) {
    const r = await scroll(page, id);
    assert.ok(
      r.reachable && r.h < 130 && r.y > 750 && r.x > 1310,
      id + JSON.stringify(r),
    );
    await continuity(page);
  }
  await page.mouse.move(77, 168);
  if (live)
    await page.waitForFunction(
      () =>
        window.lastPose.lift === 1 &&
        window.lastPose.gazeY > 0.9 &&
        window.lastPose.left > 0.85,
    );
  await drag(page, 215, 193);
  await page.waitForFunction(
    () =>
      document.querySelector(".robot-tap").getBoundingClientRect().right < 100,
  );
  await page.waitForTimeout(395);
  const pinned = await centre(page);
  assert.ok(pinned.x < 90 && pinned.y < 205 && pinned.reachable);
  assert.equal(
    await page.locator("[data-trick=wave]").getAttribute("aria-pressed"),
    "false",
  );
  await tap(page).click();
  assert.equal(
    await page.locator("[data-trick=wave]").getAttribute("aria-pressed"),
    "true",
  );
  await page.mouse.move(1120, 650);
  if (live)
    await page.waitForFunction(
      () => window.lastPose.right > 0.85 && window.lastPose.gazeY < -0.9,
    );
  // Holding a key or returning mid-scroll must preserve the chosen side.
  const intro = await scroll(page, 204);
  const name = await page.locator(".identity h1").boundingBox();
  assert.ok(intro.x - intro.w / 2 > name.x + name.width);
  await scroll(page, "contact");
  await waitFrames(page);
  assert.ok((await centre(page)).x < 90);
  await tap(page).press("ArrowDown");
  await page.waitForTimeout(480);
  const lower = await centre(page);
  assert.ok(lower.x < 90 && lower.y > 750);
  await tap(page).press("Home");
  await page.waitForTimeout(480);
  assert.ok((await centre(page)).x > 1310);
  if (live) {
    await page.waitForFunction(() => {
      const f = window.lastPose;
      return (
        !f.action &&
        !f.left &&
        !f.right &&
        !f.bank &&
        !f.gazeX &&
        !f.gazeY &&
        f.lift === 1
      );
    });
    await page.waitForTimeout(200);
    const sent = await page.evaluate(() => window.framesSent);
    await page.waitForTimeout(390);
    assert.equal(
      await page.evaluate(() => window.framesSent),
      sent,
      "fixed corner should rest",
    );
  }
  await page.locator("header .brand").click();
  await page.waitForFunction(
    () => scrollY < 1 && !document.querySelector("[data-flying]"),
  );
  const back = await centre(page);
  assert.ok(
    Math.abs(back.x - original.x) < 1 &&
      Math.abs(back.y - original.y) < 1 &&
      back.reachable,
  );
  await continuity(page);
  assert.deepEqual(log.errors, []);
  await page.close();
  console.log(
    "PASS · reversible path, 7 sections, keyboard, drag, wave, idle and return on one canvas",
  );

  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  const report = await prepare(phone);
  await phone.touchscreen.tap(100, 505);
  const streamed = await phone.evaluate(() => !!window.lastPose);
  if (streamed) await phone.waitForFunction(() => window.lastPose.left > 0.8);
  await scroll(phone, "contact");
  await phone.waitForTimeout(500);
  const corner = await centre(phone);
  assert.ok(corner.x > 300 && corner.y > 615 && corner.reachable);
  await phone.touchscreen.tap(corner.x, corner.y);
  assert.equal(
    await phone.locator("[data-trick=wave]").getAttribute("aria-pressed"),
    "true",
  );
  await phone.touchscreen.tap(57, 389);
  if (streamed)
    await phone.waitForFunction(
      () =>
        window.lastPose.left > 0.8 &&
        window.lastPose.lift === 1 &&
        !window.lastPose.action,
    );
  if (!isWebkit) {
    const cdp = await phone.context().newCDPSession(phone);
    const touch = (type, x, y) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: x === undefined ? [] : [{ x, y, id: 1 }],
      });
    // A late font above the viewport can change scrollY while the browser
    // keeps the visible contact section exactly still. Check both edges.
    const contactPosition = () =>
      phone
        .locator("#contact")
        .evaluate((section) => [
          section.getBoundingClientRect().top,
          document.documentElement.scrollHeight - scrollY - innerHeight,
        ]);
    const beforeDrag = await contactPosition();
    await touch("touchStart", corner.x, corner.y);
    for (let i = 1; i <= 12; i++) {
      if (i === 6)
        await phone.evaluate(() => dispatchEvent(new Event("pageshow")));
      await touch(
        "touchMove",
        corner.x + ((70 - corner.x) * i) / 12,
        corner.y + ((144 - corner.y) * i) / 12,
      );
    }
    await touch("touchEnd");
    await phone.waitForTimeout(500);
    const moved = await centre(phone);
    assert.ok(
      moved.x < 90 && moved.y < 300 && moved.reachable,
      JSON.stringify(moved),
    );
    assert.deepEqual(await contactPosition(), beforeDrag);
    const y = await phone.evaluate(() => scrollY);
    await touch("touchStart", 202, 265);
    for (let i = 0; i < 9; i++) await touch("touchMove", 202, 280 + i * 28);
    await touch("touchEnd");
    await phone.waitForFunction((old) => scrollY < old - 90, y);
    await scroll(phone, 0);
    const body = await centre(phone);
    await touch("touchStart", body.x, body.y);
    for (let n = 1; n <= 9; n++)
      await touch("touchMove", body.x + 12 * n, body.y + 1);
    await touch("touchEnd");
    assert.equal(await phone.locator(".xq-reset").count(), 1);
    await phone
      .locator(".xq-reset")
      .waitFor({ state: "detached", timeout: 3400 });
    if (streamed) await phone.waitForFunction(() => window.lastPose.turn === 0);
    assert.equal(await phone.evaluate(() => scrollY), 0);
  }
  await scroll(phone, "projects");
  for (const [width, height] of [
    [320, 644],
    [844, 390],
    [390, 844],
  ]) {
    await phone.setViewportSize({ width, height });
    await scroll(phone, "contact");
    await phone.waitForTimeout(470);
    const current = await centre(phone);
    assert.ok(
      current.x > 0 &&
        current.x < width &&
        current.y < height &&
        current.y > 62 &&
        current.reachable,
      JSON.stringify(current),
    );
    await continuity(phone);
  }
  await scroll(phone, 0);
  await continuity(phone);
  await phone.emulateMedia({ reducedMotion: "reduce" });
  await phone.locator(".robot-tap .ready").waitFor({ state: "detached" });
  await scroll(phone, "projects");
  assert.equal(await phone.locator(".robot-tap[data-flying]").count(), 0);

  // A slow request must not spend the time allotted for showing the pose.
  await scroll(phone, 0);
  const pose = tap(phone).locator("img");
  await pose.evaluate((i) => i.decode());
  const hold = async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2700));
    await route.continue();
  };
  await phone.route("**/images/xq/*wave.webp", hold);
  const wave = phone.locator("[data-trick=wave]");
  await wave.click();
  await pose.evaluate((i) => i.decode());
  assert.match(await pose.getAttribute("src"), /wave\.webp$/);
  await phone.waitForTimeout(1500);
  assert.equal(await wave.getAttribute("aria-pressed"), "true");
  await phone.waitForSelector('[data-trick=wave][aria-pressed="false"]');
  await pose.evaluate((i) => i.decode());
  assert.match(await pose.getAttribute("src"), /\/(dark|still)\.webp$/);

  // A missing pose should restore the default rather than leave a broken image.
  await phone.route("**/images/xq/*bow.webp", (route) => route.abort());
  await phone.locator("[data-trick=bow]").click();
  await phone.waitForSelector('[data-trick=bow][aria-pressed="false"]');
  await pose.evaluate((i) => i.decode());
  assert.match(await pose.getAttribute("src"), /\/(dark|still)\.webp$/);
  assert.ok(await pose.isVisible());
  assert.deepEqual(report.errors, []);
  console.log("PASS · delayed and unavailable stills with reduced motion");
  await phone.close();
  console.log(
    "PASS · mobile tap, attention, motion preference" +
      (isWebkit ? "" : ", touch drag and native scroll"),
  );
} finally {
  await browser.close();
}
