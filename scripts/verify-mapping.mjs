import { openBrowser, monitor, home, timeout, isWebkit } from "./browser.mjs";
import assert from "node:assert/strict";

const browser = await openBrowser();
try {
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: "reduce",
  });
  mobile.setDefaultTimeout(timeout);
  const phoneLog = monitor(mobile);
  await mobile.goto(home, { waitUntil: "networkidle" });
  assert.ok(
    !(await mobile.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .some((t) => t.name.includes("Workshop-")),
    )),
  );
  assert.equal(phoneLog.videos.length, 0);
  await mobile
    .locator("header .menu-toggle, header [aria-expanded]")
    .first()
    .tap();
  await mobile.locator('header a[href="#contributions"]').tap();
  await mobile.locator(".mission-tabs button").last().tap();
  await mobile.locator(".floor-plan.can-pick").waitFor();
  const plan = mobile.locator(".floor-plan");
  await plan.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const point = async (page, x, y) =>
    page.locator(".floor-plan").evaluate(
      (el, [x, y]) => {
        const p = new DOMPoint(x * 20 + 10, y * 20 + 10).matrixTransform(
          el.getScreenCTM(),
        );
        return [p.x, p.y];
      },
      [x, y],
    );
  await mobile.touchscreen.tap(...(await point(mobile, 25, 17)));
  await mobile.locator(".mission-run").filter({ hasText: "导航" }).waitFor();
  await mobile.locator(".paint-tools button").first().tap();
  await mobile.touchscreen.tap(...(await point(mobile, 10, 15)));
  assert.match(await mobile.locator(".plane-metric").innerText(), /路径 3 步/);
  await mobile.locator(".mission-run").tap();
  await mobile.locator('.mission-body[data-step="1"]').waitFor();
  assert.equal(await mobile.evaluate(() => document.body.scrollWidth), 390);
  assert.deepEqual(phoneLog.errors, []);
  assert.equal(phoneLog.videos.length, 0);
  await mobile.close();
  console.log(
    "Touch navigation, cell editing, goal selection and on-demand loading passed",
  );

  const page = await browser.newPage({
    viewport: { width: 1370, height: 920 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(timeout);
  const { errors, videos } = monitor(page);
  await page.goto(new URL("#contributions", home).href, {
    waitUntil: "domcontentloaded",
  });
  const tabs = page.locator(".mission-tabs button"),
    action = page.locator(".mission-run"),
    metric = page.locator(".plane-metric");
  const feedback = page.locator(".mission-card p"),
    map = page.locator(".floor-plan");
  const at = async (i, s) => {
    await page
      .locator(
        '.mission-body[data-index="' +
          i +
          '"][data-step="' +
          s +
          '"][data-moving="false"]',
      )
      .waitFor();
  };
  async function click(i, s) {
    await action.click();
    await at(i, s);
  }
  const align = async () =>
    map.evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
  async function pick(x, y) {
    await align();
    await page.mouse.click(...(await point(page, x, y)));
  }
  async function stroke(x, y, u, v) {
    await align();
    await page.mouse.move(...(await point(page, x, y)));
    await page.mouse.down();
    await page.mouse.move(...(await point(page, u, v)), { steps: 10 });
    await page.mouse.up();
  }
  await at(0, 0);
  assert.equal(await tabs.count(), 5);
  assert.equal(videos.length, 0);
  const pct = async () => Number((await metric.innerText()).match(/\d+/)[0]);
  const start = await pct();
  await click(0, 1);
  const base = await pct();
  await pick(34, 16);
  assert.match(await feedback.innerText(), /避开墙壁/);
  await pick(7, 17);
  assert.equal(await page.locator(".feedback-warn").count(), 0);
  await click(0, 2);
  assert.ok(start < base && base < (await pct()));
  await click(1, 0);
  assert.equal(await page.locator("#snapshot").inputValue(), "4");
  const marks = [];
  for (let n = 1; n <= 9; n++) {
    const slider = page.locator("#snapshot");
    await slider.press(n === 1 ? "Home" : "ArrowRight");
    await page
      .locator(".checkpoint b")
      .filter({ hasText: n + " / 9" })
      .waitFor();
    marks.push(await pct());
  }
  assert.ok(
    marks.every((v, i) => i === 0 || v >= marks[i - 1]) && marks[0] < marks[8],
  );
  await page.locator("#snapshot").press("Home");
  for (let n = 1; n < 4; n++)
    await page.locator("#snapshot").press("ArrowRight");
  await click(1, 1);
  await pick(9, 16);
  await click(1, 2);
  assert.ok((await pct()) > marks[3]);
  await click(2, 0);
  await click(2, 1);
  await stroke(14, 4, 16, 8);
  assert.match(await feedback.innerText(), /同时框住/);
  await click(2, 1);
  await page.locator(".suggest").click();
  await stroke(14, 3, 21, 8);
  assert.equal(await page.locator(".feedback-warn").count(), 0);
  await click(2, 2);
  await pick(19, 6);
  assert.match(await feedback.innerText(), /选框外/);
  await pick(23, 10);
  await click(2, 3);
  assert.match(await page.locator(".level-state").innerText(), /目标可达/);
  await click(2, 4);
  await click(3, 0);
  await click(3, 1);
  await click(3, 2);
  assert.match(await feedback.innerText(), /保存被拒绝/);
  await click(3, 3);
  assert.match(await page.locator(".level-state").innerText(), /两侧已连接/);
  await click(3, 4);
  await click(4, 0);
  assert.match(await metric.innerText(), /暂无路径/);
  await click(4, 0);
  const original = await metric.innerText();
  assert.match(original, /路径 27 步/);
  const tools = page.locator(".paint-tools button"),
    history = page.locator(".edit-history button");
  await tools.nth(1).click();
  await stroke(18, 15, 18, 18);
  assert.match(await metric.innerText(), /暂无路径/);
  await click(4, 0);
  assert.match(await feedback.innerText(), /没有可走的路线/);
  await history.nth(1).click();
  assert.equal(await metric.innerText(), original);
  await history.nth(2).click();
  assert.match(await metric.innerText(), /暂无路径/);
  await history.nth(1).click();
  await history.first().click();
  assert.ok(await tools.first().isDisabled());
  assert.match(await metric.innerText(), /暂无路径/);
  await click(4, 0);
  assert.equal(await metric.innerText(), original);
  await tools.nth(3).click();
  await pick(34, 16);
  assert.match(await metric.innerText(), /暂无路径/);
  await history.nth(1).click();
  await tools.first().click();
  await pick(7, 17);
  assert.match(await feedback.innerText(), /起点以外/);
  await map.press("ArrowLeft");
  await map.press("Enter");
  assert.match(await metric.innerText(), /路径 17 步/);
  await click(4, 1);
  await page.locator(".mission-tabs button svg").nth(4).waitFor();
  assert.equal(await page.locator(".mission-tabs button svg").count(), 5);
  await page.locator(".field-note summary").click();
  assert.match(
    await page.locator(".field-note a").getAttribute("href"),
    /service-map-rbnx\/pull\/40$/,
  );
  await tabs.first().click();
  await at(0, 2);
  await tabs.last().click();
  await at(4, 1);
  assert.ok(await history.nth(1).isEnabled());
  await page.locator(".replay-map").click();
  assert.ok(await history.nth(1).isDisabled());
  assert.equal(videos.length, 0);
  console.log(
    "All five mapping tasks, nine checkpoints, rejected edits, graph checks, history and keyboard passed",
  );

  await tabs.nth(2).click();
  await page.locator(".seek-film").click();
  const player = page.locator("video.mapping-player");
  const waitForVideo = async (time) =>
    page.waitForFunction((t) => {
      const v = document.querySelector("video.mapping-player");
      return (
        v &&
        !v.seeking &&
        v.readyState >= 2 &&
        v.currentTime >= t - 0.12 &&
        v.currentTime < t + 3
      );
    }, time);
  await waitForVideo(121.375);
  const data = await player.evaluate((v) => ({
    width: v.videoWidth,
    height: v.videoHeight,
    duration: v.duration,
    muted: v.muted,
    err: v.error?.code,
  }));
  assert.deepEqual(
    [data.width, data.height, data.muted, data.err],
    [1280, 720, false, undefined],
  );
  assert.ok(Math.abs(data.duration - 179) < 0.15);
  const chapters = page.locator(".chapters button");
  assert.equal(await chapters.count(), 7);
  await player.evaluate((v) => {
    for (const track of v.textTracks) track.mode = "hidden";
  });
  await page.waitForFunction(
    () =>
      [...document.querySelector("video.mapping-player").textTracks].filter(
        (t) => t.cues?.length === 43,
      ).length === 2,
  );
  assert.deepEqual(
    await player.evaluate((v) => Array.from(v.textTracks, (t) => t.language)),
    ["en", "zh"],
  );
  for (const [i, time] of [
    0, 66.5, 80.5, 100.375, 121.375, 146.5, 162.375,
  ].entries()) {
    await chapters.nth(i).click();
    await waitForVideo(time);
    assert.equal(await chapters.nth(i).getAttribute("aria-current"), "step");
  }
  await page.waitForFunction(
    () => document.querySelector("video.mapping-player").currentTime > 162.65,
  );
  await player.evaluate((v) => {
    v.currentTime = 178.2;
    void v.play();
  });
  await page.waitForFunction(
    () => document.querySelector("video.mapping-player").ended,
  );
  await page.keyboard.press("Escape");
  await page.locator(".mapping-film").waitFor({ state: "detached" });
  if (!isWebkit)
    assert.ok(
      await page
        .locator(".seek-film")
        .evaluate((el) => document.activeElement === el),
    );
  await page.locator(".locale").click();
  await page.locator(".film-preview").click();
  await waitForVideo(0);
  assert.equal(
    await player.locator("track[default]").getAttribute("srclang"),
    "en",
  );
  await page.locator(".film-head button").click();
  assert.equal(await player.count(), 0);
  console.log(
    "7 chapter seeks, full duration, end playback and 2 × 43 timed captions passed",
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await tabs.first().click();
  await page.locator(".replay-map").click();
  await action.click();
  await page.locator('.mission-body[data-moving="true"]').waitFor();
  await action.click();
  await page
    .locator(".level-state")
    .filter({ hasText: /Paused/ })
    .waitFor();
  const frozen = await page.locator(".travel-meter i").getAttribute("style");
  await page.waitForTimeout(220);
  assert.equal(
    await page.locator(".travel-meter i").getAttribute("style"),
    frozen,
  );
  await action.click();
  await at(0, 1);
  await action.click();
  await page.locator('.mission-body[data-moving="true"]').waitFor();
  await page.locator(".replay-map").click();
  await at(0, 0);
  assert.equal(start, await pct());
  if (await page.locator(".expand-map").isVisible()) {
    await page.locator(".expand-map").click();
    await page.waitForFunction(() => !!document.fullscreenElement);
    await page.locator(".expand-map").click();
    await page.waitForFunction(() => !document.fullscreenElement);
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS · rendered motion, pause, resume, reset and supported fullscreen controls",
  );
} finally {
  await browser.close();
}
