import assert from "node:assert/strict";
import { openBrowser, home, isWebkit, monitor, timeout } from "./browser.mjs";
import { verifyJoints } from "./verify-joints.mjs";

const browser = await openBrowser();
const center = async (el) => {
  const box = await el.boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
};
async function open(mobile = false) {
  const page = await browser.newPage({
    viewport: mobile
      ? { width: 390, height: 844 }
      : { width: 1440, height: 900 },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1,
  });
  const log = monitor(page);
  page.setDefaultTimeout(Math.max(15000, timeout));
  await page.addInitScript(() => {
    const send = Worker.prototype.postMessage;
    window.sizes = [];
    Worker.prototype.postMessage = function (message, ...args) {
      if (message.kind === "frame") {
        window.pose = { ...message.frame };
        if (message.size) window.sizes.push(message.size[0]);
      }
      return send.call(this, message, ...args);
    };
    window.path = [];
    addEventListener("scroll", () => window.path.push(scrollY), {
      passive: true,
    });
  });
  await page.goto(home, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#root[data-mounted]");
  await page.waitForSelector(".robot-tap canvas.ready");
  await page.evaluate(() => document.fonts.ready);
  return { page, log, tap: page.locator(".robot-tap") };
}
async function jump(page, y) {
  await page.evaluate((s) => {
    if (typeof s === "string")
      document.getElementById(s).scrollIntoView({ behavior: "instant" });
    else scrollTo({ top: s, behavior: "instant" });
  }, y);
  await page.waitForTimeout(115);
}
async function wheel(page, dy) {
  await page.evaluate(() => (window.path = []));
  await page.mouse.wheel(0, dy);
  await page.waitForTimeout(600);
  return page.evaluate(() => window.path);
}

async function flightPath(tap) {
  const { out, back, sameCanvas, sizes } = await tap.evaluate(async (el) => {
    const canvas = el.querySelector("canvas.ready");
    const frame = () => new Promise(requestAnimationFrame);
    const pose = () => {
      const r = el.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2, r.height];
    };
    const end = document.getElementById("home").offsetHeight;
    const move = (top) => scrollTo({ top, behavior: "instant" });
    const out = [pose()];
    // Leave three display frames between inputs, then jump back in one go.
    // The same canvas must move in between events in both directions.
    for (let i = 1; i <= 8; i++) {
      move((i * end) / 8);
      for (let j = 0; j < 4; j++) {
        await frame();
        out.push(pose());
      }
    }
    const wait = async (arr, done) => {
      const start = performance.now();
      while (!done()) {
        await frame();
        arr.push(pose());
        if (performance.now() - start > 1000) throw Error("XQ missed landing");
      }
    };
    await wait(out, () => el.hasAttribute("data-docked"));
    // A short stop at the corner before reversing should not cost a
    // second pair of WebGL surface allocations.
    await new Promise((done) => setTimeout(done, 360));
    const back = [pose()];
    move(0);
    await wait(back, () => !el.hasAttribute("data-flying"));
    return {
      out,
      back,
      sameCanvas: canvas === el.querySelector("canvas.ready"),
      sizes: window.sizes,
    };
  });
  assert.ok(sameCanvas);
  assert.ok(
    sizes.every((width) => width === sizes[0]),
    "surface size changed on a quick return",
  );
  const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  const total = distance(out[0], out.at(-1));
  assert.ok(total > 200 && distance(out[0], back.at(-1)) < 1);
  for (const [path, direction, minimum] of [
    [out, 1, 14],
    [back, -1, 7],
  ]) {
    const steps = path.slice(1).map((pose, i) => {
      assert.ok((pose[1] - path[i][1]) * direction >= -0.1, "vertical jump");
      assert.ok((pose[2] - path[i][2]) * direction <= 0.1, "scale reversed");
      return distance(pose, path[i]);
    });
    assert.ok(
      steps.filter((s) => s > 0.05).length >= minimum,
      JSON.stringify(steps),
    );
    assert.ok(Math.max(...steps) < total * 0.25, JSON.stringify(steps));
  }
}

// A clipped fixed descendant can have a valid rectangle and be hit-testable
// even when Safari has stopped compositing it. Check the actual visor pixels.
async function visible(page, tap) {
  const [x, y] = await center(tap);
  const r = await tap.boundingBox();
  const png = await page.screenshot({
    scale: "css",
    clip: {
      x: Math.ceil(r.x),
      y: Math.ceil(r.y),
      width: Math.floor(r.width - 1),
      height: Math.floor(r.height * 0.54),
    },
  });
  const stats = await page.evaluate(
    async ({ url, x, y }) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(image, 0, 0);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let glow = 0,
        visor = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i],
          g = pixels[i + 1],
          b = pixels[i + 2];
        if (g > 117 && b > 170 && b - r > 70 && g - r > 40) glow++;
        if (Math.max(r, g, b) < 80) visor++;
      }
      const el = document.querySelector(".robot-tap");
      return {
        visor,
        glow,
        unclipped: el.parentElement === document.body,
        reachable: document.elementFromPoint(x, y) === el,
      };
    },
    { url: "data:image/png;base64," + png.toString("base64"), x, y },
  );
  assert.ok(
    stats.reachable && stats.unclipped && stats.glow >= 3 && stats.visor >= 80,
    JSON.stringify(stats),
  );
}

async function swipe(page) {
  const client = await page.context().newCDPSession(page);
  const heading = await page.evaluate(() =>
    Math.round(
      document.querySelector("#experience").getBoundingClientRect().top +
        scrollY -
        document.querySelector("header").offsetHeight,
    ),
  );
  const gesture = async (start, length) => {
    await jump(page, start);
    const touch = (type, y) =>
      client.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: y === undefined ? [] : [{ x: 96, y, id: 1 }],
      });
    await touch("touchStart", 590);
    for (let i = 1; i <= 12; i++) {
      await page.waitForTimeout(22);
      await touch("touchMove", 590 - (i * length) / 12);
    }
    await page.waitForTimeout(150);
    const held = await page.evaluate(() => scrollY);
    await page.evaluate(() => (window.path = []));
    await touch("touchEnd");
    await page.waitForTimeout(620);
    return [
      held,
      await page.evaluate(() => scrollY),
      await page.evaluate(() => Math.max(...window.path)),
    ];
  };
  const [held, at] = await gesture(heading - 166, 162);
  assert.ok(
    held < heading - 4 && held > heading - 44 && Math.abs(at - heading) <= 1,
    JSON.stringify({ held, at, heading }),
  );
  const [near, aligned, peak] = await gesture(heading - 260, 195);
  assert.ok(
    near < heading - 59 &&
      Math.abs(aligned - heading) <= 1 &&
      peak > heading + 2 &&
      peak <= heading + 10,
    JSON.stringify({ near, aligned, peak, heading }),
  );
  const [past, end] = await gesture(heading, 50);
  assert.ok(
    past > heading + 18 && Math.abs(past - end) <= 1,
    "a swipe away must release the heading",
  );
  await client.detach();
  console.log("PASS · native touch pan, snap after lift and continued reading");
}

async function attention(page, tap, mobile) {
  const [x, y] = await center(tap);
  const live = await page.evaluate(() => !!window.pose);
  if (mobile) await page.touchscreen.tap(x, y);
  else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 3, y - 2);
    await page.mouse.up();
    for (let j = 0; j < 16; j++)
      await page.mouse.move(x + Math.sin(j * 1.4) * 18, y + Math.cos(j) * 12);
  }
  const wave = page.locator("[data-trick=wave]");
  await page.waitForTimeout(410);
  assert.equal(await wave.getAttribute("aria-pressed"), "true");
  if (live) {
    const pose = await page.evaluate(() => window.pose);
    assert.ok(
      pose.action === "wave" &&
        !pose.release &&
        pose.left < 0.04 &&
        pose.right < 0.04,
      JSON.stringify(pose),
    );
  }
  if (mobile) await page.touchscreen.tap(32, 312);
  else await page.mouse.move(133, 244);
  if (live)
    await page.waitForFunction(
      () => !window.pose.action && window.pose.left > 0.8,
    );
  await page.waitForSelector("[data-trick=wave][aria-pressed=false]");
}

try {
  await verifyJoints(browser);
  // The map module can arrive after the first scroll has already ended.
  const landscape = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  landscape.setDefaultTimeout(Math.max(15000, timeout));
  await landscape.route("**/assets/Workshop-*.js", async (route) => {
    await new Promise((done) => setTimeout(done, 650));
    await route.continue();
  });
  const image = Promise.withResolvers();
  await landscape.route(/\/hero-go2\.(avif|webp)$/, async (route) => {
    await image.promise;
    await route.continue();
  });
  await landscape.goto(new URL("#contributions", home).href, {
    waitUntil: "domcontentloaded",
  });
  await landscape.waitForSelector(".robot-tap[data-docked] canvas.ready");
  await landscape.waitForSelector(".mission-line");
  const expand = landscape.locator(".expand-map");
  if (await expand.isVisible()) {
    assert.ok(
      await expand.evaluate((button) => {
        const r = button.getBoundingClientRect();
        const xq = document.querySelector(".robot-tap").getBoundingClientRect();
        return (
          r.right < xq.left &&
          button.contains(
            document.elementFromPoint(
              r.left + r.width / 2,
              r.top + r.height / 2,
            ),
          )
        );
      }),
      "landscape fullscreen control must clear the dock",
    );
  }
  // WebKit may update the fragment but defer movement until the load
  // event. A reader can tap the brand while an image is still pending.
  try {
    assert.notEqual(
      await landscape.evaluate(() => document.readyState),
      "complete",
    );
    await landscape.locator("header .brand").click();
    await landscape.waitForFunction(
      () =>
        location.hash === "#home" &&
        scrollY < 1 &&
        !document.querySelector(".robot-tap[data-flying]"),
      undefined,
      { timeout: 1900 },
    );
  } finally {
    image.resolve();
  }
  await landscape.waitForLoadState("load");
  assert.equal(await landscape.evaluate(() => scrollY), 0);
  assert.ok(
    await landscape.locator(".tricks").evaluate((panel) => {
      const r = panel.getBoundingClientRect();
      return (
        !panel.inert &&
        r.bottom <= innerHeight &&
        r.top >
          document.querySelector(".robot-tap").getBoundingClientRect().bottom
      );
    }),
    "landscape gesture bar must be visible below XQ",
  );
  await landscape.close();
  console.log(
    "PASS · delayed map and immediate return with a pending image in landscape",
  );
  for (const mobile of [false, true]) {
    const { page, tap, log } = await open(mobile);
    await flightPath(tap);
    await attention(page, tap, mobile);
    if (!mobile) {
      await page.mouse.move(470, 329);
      const notch = await wheel(page, 120);
      assert.ok(
        notch.length >= 4 &&
          notch.at(-1) === 120 &&
          notch.every((y, i) => !i || y >= notch[i - 1]),
        JSON.stringify(notch),
      );
      const heading = await page.evaluate(() =>
        Math.round(
          document.getElementById("experience").getBoundingClientRect().top +
            scrollY -
            document.querySelector("header").offsetHeight,
        ),
      );
      await jump(page, heading - 155);
      const aligned = await wheel(page, 120);
      assert.ok(
        Math.abs(aligned.at(-1) - heading) <= 1 &&
          Math.max(...aligned) > heading &&
          Math.max(...aligned) < heading + 9,
        JSON.stringify(aligned),
      );
      const leave = await wheel(page, 40);
      assert.equal(leave.at(-1), heading + 40);
      await jump(page, heading - 208);
      const near = await wheel(page, 120);
      assert.ok(
        Math.abs(near.at(-1) - heading) <= 1 &&
          Math.max(...near) > heading + 3 &&
          Math.max(...near) <= heading + 13,
        JSON.stringify(near),
      );
      await page.mouse.wheel(0, 240);
      await page.waitForFunction((y) => scrollY > y + 60, heading);
      await page.mouse.wheel(0, -120);
      await page.waitForTimeout(450);
      const reversal = await page.evaluate(() => window.path);
      assert.ok(
        Math.max(...reversal) - reversal.at(-1) > 77,
        JSON.stringify(reversal),
      );
      const native = await page.evaluate(() => {
        function passes(options, target = document.body) {
          return target.dispatchEvent(
            new WheelEvent("wheel", {
              deltaY: 120,
              cancelable: true,
              bubbles: true,
              ...options,
            }),
          );
        }
        const input = document.createElement("textarea");
        document.body.append(input);
        const events = [
          passes({ ctrlKey: true }),
          passes({ shiftKey: true }),
          passes({ deltaX: 200 }),
          passes({}, input),
          passes({ deltaY: 7.5 }),
          passes({ deltaY: 60 }),
        ];
        input.remove();
        return events;
      });
      assert.ok(
        native.every(Boolean),
        "zoom, horizontal wheel, controls and trackpad must stay native",
      );
      const theme = page.locator("header .theme");
      await page.mouse.move(...(await center(theme)));
      await page.mouse.down();
      await page.waitForTimeout(105);
      assert.ok(
        await theme.evaluate(
          (el) => parseFloat(getComputedStyle(el).scale) < 1,
        ),
      );
      await page.mouse.up();
      assert.ok(
        await theme.evaluate((el) =>
          el
            .getAnimations()
            .some((a) =>
              a.effect.getKeyframes().some((f) => parseFloat(f.scale) > 1),
            ),
        ),
      );
      await page.waitForTimeout(335);
      assert.equal(
        await theme.evaluate((el) => getComputedStyle(el).scale),
        "none",
      );
      console.log(
        "PASS · damped notches, rebound, release, reversal, native inputs and press spring",
      );
    }
    if (mobile && !isWebkit) await swipe(page);
    // Hold the map until after a fast visitor reaches the footer. Larger
    // text makes the real task taller than its estimated loading space.
    const map = Promise.withResolvers();
    if (mobile) {
      await page.route("**/assets/Workshop-*.js", async (route) => {
        await map.promise;
        await route.continue();
      });
      await page.addStyleTag({
        content: ".mission-card > p {font-size:24px;line-height:1.9}",
      });
    }
    let corner;
    for (const id of [
      "experience",
      "projects",
      "contributions",
      "research",
      "contact",
    ]) {
      await jump(page, id);
      if (!corner)
        await page.waitForSelector(".robot-tap[data-docked]", { timeout: 950 });
      await page.waitForTimeout(255);
      const pos = await center(tap);
      if (corner)
        assert.ok(
          Math.hypot(pos[0] - corner[0], pos[1] - corner[1]) < 1,
          JSON.stringify({ id, corner, pos }),
        );
      corner = pos;
      await visible(page, tap);
    }
    const back = page.locator("footer .text-link");
    if (mobile) {
      const placeholder = await page.locator(".lab-loading").boundingBox();
      const before = (await back.boundingBox()).y;
      map.resolve();
      await page.waitForSelector(".mission-line");
      const live = await page.locator(".workshop").boundingBox();
      assert.ok(live.height - placeholder.height > 45);
      const after = (await back.boundingBox()).y;
      assert.ok(
        Math.abs(after - before) <= 1.5,
        JSON.stringify({ before, after }),
      );
      console.log(
        "PASS · stable reading position when a late map grows above the viewport",
      );
    }
    await attention(page, tap, mobile);
    assert.ok(
      await back.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return el.contains(
          document.elementFromPoint(r.right - 5, r.top + r.height / 2),
        );
      }),
    );
    await back.click();
    await page.waitForFunction(() => scrollY < 1);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await jump(page, "projects");
    await tap.locator("img").evaluate((img) => img.decode());
    assert.equal(await tap.getAttribute("data-flying"), null);
    if (!mobile)
      assert.ok(
        await page.evaluate(() =>
          document.body.dispatchEvent(
            new WheelEvent("wheel", {
              deltaY: 120,
              cancelable: true,
              bubbles: true,
            }),
          ),
        ),
      );
    await visible(page, tap);
    await jump(page, 125);
    await page.evaluate(() => dispatchEvent(new Event("resize")));
    await jump(page, 0);
    assert.equal(
      await page.locator(".tricks").evaluate((el) => el.inert),
      false,
    );
    assert.deepEqual(log.errors, []);
    console.log(
      "PASS ·",
      isWebkit ? "WebKit" : "Chromium",
      mobile ? "touch" : "mouse",
      "quiet zone, gesture release, fixed dock pixels, footer and reduced motion",
    );
    await page.close();
  }
} finally {
  await browser.close();
}
