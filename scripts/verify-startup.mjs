import assert from "node:assert/strict";
import { openBrowser, home, isWebkit, timeout, monitor } from "./browser.mjs";

const browser = await openBrowser();
try {
  // Keep the main module pending to reproduce slow arrival on a cold visit.
  const page = await browser.newPage({
    viewport: { width: 1366, height: 800 },
  });
  page.setDefaultTimeout(timeout);
  const { errors } = monitor(page);
  // Reproduce a coalesced hidden + visible update during scroll restoration.
  await page.addInitScript(() => {
    const NativeObserver = window.IntersectionObserver;
    window.IntersectionObserver = class extends NativeObserver {
      constructor(callback, options) {
        super((entries, observer) => {
          const latest = entries.at(-1);
          if (
            latest.isIntersecting &&
            latest.target.querySelector(".lab-loading")
          ) {
            window.batchedLab = true;
            callback(
              [{ target: latest.target, isIntersecting: false }, ...entries],
              observer,
            );
          } else callback(entries, observer);
        }, options);
      }
    };
  });
  const media = [],
    shots = [];
  page.on("request", (r) => {
    if (/\/(streams|videos)\//.test(r.url())) media.push(r.url());
    if (/\/(hero-go2|hero-perception|simulation)\.(?:webp|avif)$/.test(r.url()))
      shots.push(r.url());
  });
  let release;
  const lock = new Promise((resolve) => {
    release = resolve;
  });
  await page.route("**/assets/index-*.js", async (route) => {
    await lock;
    await route.continue();
  });
  await page.goto(home, { waitUntil: "commit" });
  await page.locator(".robot-tap canvas.ready").waitFor();
  assert.equal(await page.locator("#root[data-mounted]").count(), 0);
  await page.locator("[data-trick=heart]").click();
  assert.equal(
    await page.locator("[data-trick=heart]").getAttribute("aria-pressed"),
    "true",
  );
  await page.evaluate(() => {
    window.initialCanvas = document.querySelector(".robot-tap canvas");
  });
  await page.locator(".stills img").nth(2).waitFor({ state: "attached" });
  await page
    .locator(".stills img")
    .evaluateAll((nodes) => Promise.all(nodes.map((n) => n.decode())));
  const before = shots.length;
  assert.equal(before, 3);
  for (const i of [1, 0, 2]) {
    await page.locator(".showcase button").nth(i).click();
    assert.equal(
      await page.locator(".still").nth(i).getAttribute("aria-hidden"),
      "false",
    );
  }
  assert.equal(shots.length, before);
  assert.deepEqual(media, []);
  await page.locator(".clip").nth(1).click();
  release();
  await page.locator("#root[data-mounted]").waitFor({ state: "attached" });
  await page.waitForFunction(() =>
    document.querySelector('.poster[data-film="tracking"]'),
  );
  assert.equal(
    await page.locator(".still").nth(2).getAttribute("aria-hidden"),
    "false",
  );
  assert(
    await page.evaluate(
      () =>
        window.initialCanvas === document.querySelector(".robot-tap canvas"),
    ),
  );
  await page
    .locator("#contributions")
    .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await page.locator(".mission-tabs").waitFor();
  assert(await page.evaluate(() => window.batchedLab));
  assert.deepEqual(errors, []);
  await page.close();
  console.log(
    "PASS · XQ and all three scenes work before the page module, early project choice survives hydration",
  );
  const playback = await browser.newPage({ reducedMotion: "reduce" });
  playback.setDefaultTimeout(timeout);
  const traffic = [];
  playback.on("request", (r) => {
    if (/\/(videos|streams)\//.test(r.url())) traffic.push(r.url());
  });
  const log = monitor(playback);
  await playback.goto(home, { waitUntil: "networkidle" });
  assert.deepEqual(traffic, []);
  const supported = await playback.evaluate(
    () =>
      typeof MediaSource !== "undefined" &&
      MediaSource.isTypeSupported('video/mp4; codecs="avc1.64001f, mp4a.40.2"'),
  );
  const warm = supported
    ? playback.waitForRequest(
        (r) =>
          r.url().includes("/streams/navigation-") &&
          r.url().endsWith("/0.m4s"),
      )
    : undefined;
  await playback
    .locator(".poster")
    .evaluate((el) =>
      el.scrollIntoView({ behavior: "instant", block: "center" }),
    );
  await warm;
  assert(traffic.every((u) => u.endsWith("/0.m4s")));
  const player = playback.locator(".demo video");
  await playback.locator(".poster").click();
  await player.evaluate((v) => {
    v.muted = true;
    return v.play();
  });
  const stream = await player.evaluate((v) => v.src.startsWith("blob:"));
  if (!isWebkit && supported) assert(stream, "expected segmented playback");
  await playback.waitForFunction(
    () => document.querySelector(".demo video").currentTime > 0.25,
  );
  const seek = async (t) => {
    await player.evaluate((v, time) => {
      v.currentTime = time;
      void v.play();
    }, t);
    await playback.waitForFunction((time) => {
      const v = document.querySelector(".demo video");
      return (
        !v.seeking &&
        v.readyState >= 2 &&
        v.currentTime >= time + 0.08 &&
        v.currentTime < time + 3
      );
    }, t);
  };
  for (const t of [47, 86, 1, 33, 88.95]) await seek(t);
  await playback.waitForFunction(
    () => document.querySelector(".demo video").ended,
  );
  await seek(0.25);
  assert.equal(await player.evaluate((v) => v.videoWidth), 1280);
  assert.equal(await player.evaluate((v) => v.src.startsWith("blob:")), stream);
  await playback.locator(".clip").nth(2).click();
  assert.equal(await player.count(), 0);
  assert.deepEqual(log.errors, []);
  console.log(
    "PASS · no video traffic on landing, bounded previews, reverse seeks, replay and switch",
    stream ? "MSE" : "MP4",
  );
  await playback.close();

  // Block all segments. Playback must fall back to the source MP4 and preserve audio.
  const native = await browser.newPage({ reducedMotion: "reduce" });
  native.setDefaultTimeout(timeout);
  const fallback = monitor(native);
  await native.route("**/streams/**", (r) => r.abort("failed"));
  await native.goto(home, { waitUntil: "domcontentloaded" });
  await native.locator(".poster").click();
  await native.waitForFunction(() => {
    const v = document.querySelector(".demo video");
    return (
      v?.src.endsWith("/videos/navigation.mp4") &&
      v.videoWidth === 1280 &&
      !v.error
    );
  });
  assert.deepEqual(fallback.errors, []);
  await native.close();
  console.log("PASS · direct MP4 fallback after stream failure");
} finally {
  await browser.close();
}
