import assert from "node:assert/strict";
import { home, openBrowser, timeout } from "./browser.mjs";

// Exercise actual media decoders and range responses. Only the test browser
// holds one response and interrupts another, never the public service.
const browser = await openBrowser();
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(Math.max(32000, timeout));
  const native = [];
  page.on("request", (r) => {
    if (r.url().includes("/videos/navigation.mp4")) native.push(r.url());
  });
  await page.addInitScript(() => {
    const request = window.fetch.bind(window);
    const net = (window.networkSample = {
      leads: 0,
      ranges: [],
      failed: false,
    });
    window.fetch = async (path, options) => {
      const match = String(path).match(
        /\/streams\/navigation-[\da-f]+\/([01])\.m4s$/,
      );
      if (!match) return request(path, options);
      const first = match[1] === "0";
      const range = new Headers(options.headers).get("range");
      if (range) {
        net.ranges.push(range);
        return request(path, options);
      }
      if (first) net.leads++;
      if ((first && net.leads > 1) || (!first && net.failed))
        return request(path, options);
      const res = await request(path, options);
      const data = new Uint8Array(await res.arrayBuffer());
      let offset = 0;
      const chunk = first ? Math.ceil(data.length / 4) : 32768;
      return new Response(
        new ReadableStream(
          {
            async pull(controller) {
              if (offset && !first) {
                net.failed = true;
                controller.error(new TypeError("Interrupted transfer"));
                return;
              }
              if (offset)
                await new Promise((resolve) => setTimeout(resolve, 4250));
              options.signal.throwIfAborted();
              controller.enqueue(data.subarray(offset, offset + chunk));
              offset += chunk;
              if (offset >= data.length) controller.close();
            },
          },
          { highWaterMark: 0 },
        ),
      );
    };
  });
  await page.goto(home);
  if (
    await page.evaluate(
      () =>
        typeof MediaSource === "undefined" ||
        !MediaSource.isTypeSupported(
          'video/mp4; codecs="avc1.64001f, mp4a.40.2"',
        ),
    )
  ) {
    console.log("Native MP4 only on this browser");
  } else {
    const poster = page.locator(".poster");
    await poster.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => window.networkSample.leads === 1);
    await poster.click();
    await page.waitForFunction(() => {
      const v = document.querySelector(".demo video");
      return (
        v &&
        (v.src.includes("/videos/") ||
          (v.buffered.length &&
            v.buffered.end(0) > 5.35 &&
            v.currentTime > 0.7))
      );
    });
    const sample = await page.evaluate(() => window.networkSample);
    assert.deepEqual(native, [], JSON.stringify(sample));
    assert.equal(sample.leads, 1);
    assert.ok(sample.failed);
    assert.deepEqual(sample.ranges, ["bytes=32768-"]);
    console.log(
      "PASS · slow preview kept on play and interrupted fragment resumed at byte 32768",
    );

    // Hold a real media request across reload. WebKit rejects the old fetch
    // before pagehide. A retry from that document triggers a page error.
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const segment = "**/streams/sport-*/1.m4s";
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    await page.route(segment, async (route) => {
      await gate;
      await route.abort().catch(() => {});
    });
    await page.locator(".clip").nth(3).click();
    const started = page.waitForRequest(segment);
    await poster.click();
    await started;
    await page.reload({ waitUntil: "domcontentloaded" });
    release();
    await poster.waitFor();
    assert.deepEqual(errors, []);
    console.log("PASS · reload cancels pending media without a stale retry");
  }
  await page.close();

  const film = await browser.newPage({ reducedMotion: "reduce" });
  film.setDefaultTimeout(Math.max(18000, timeout));
  await film.route("**/streams/go2-map-*/0.m4s", (r) => r.abort("failed"));
  await film.goto(new URL("#contributions", home).href);
  await film.locator(".mission-tabs button").nth(2).click();
  await film.locator(".seek-film").click();
  const ready = (time) =>
    film.waitForFunction((t) => {
      const v = document.querySelector(".mapping-player");
      return (
        !v.seeking &&
        v.readyState >= 2 &&
        v.currentTime >= t - 0.12 &&
        v.currentTime < t + 3
      );
    }, time);
  await ready(121.375);
  await film.locator(".chapters button").first().click();
  await film.waitForFunction(() => {
    const v = document.querySelector(".mapping-player");
    return (
      v.src.endsWith("/videos/go2-map.mp4") && v.readyState >= 2 && !v.seeking
    );
  });
  const target = await film
    .locator(".mapping-player")
    .evaluate((v) => v.currentTime);
  assert.ok(target < 3, "Expected opening chapter, reached " + target);
  await ready(0);
  console.log("PASS · a seek to zero survives fallback from a later chapter");
  await film.close();
} finally {
  await browser.close();
}
