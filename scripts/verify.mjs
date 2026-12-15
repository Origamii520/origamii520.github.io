import { openBrowser, home, monitor, folder, timeout } from "./browser.mjs";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

const browser = await openBrowser();
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(timeout);
  const { errors, videos } = monitor(page);
  await page.clock.setFixedTime(new Date(2026, 9, 30, 21, 0));
  await page.goto(home, { waitUntil: "networkidle" });
  assert.equal(videos.length, 0);
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  assert.doesNotMatch(await page.locator("#home").innerText(), /实习|intern/i);
  assert.match(
    await page.locator("#experience").innerText(),
    /机器人软件实习生/,
  );
  const layouts = [];
  for (const lang of ["zh-CN", "en"]) {
    if (lang === "en")
      await page.getByRole("button", { name: /Switch to English/ }).click();
    assert.equal(await page.locator("html").getAttribute("lang"), lang);
    assert.doesNotMatch(
      await page.locator("#home").innerText(),
      /实习|intern/i,
    );
    for (const width of [
      320, 360, 375, 390, 412, 540, 720, 721, 768, 860, 861, 1024, 1280, 1440,
      1920,
    ]) {
      await page.setViewportSize({ width, height: width < 550 ? 820 : 900 });
      const problems = await page.evaluate(() => {
        const issues = [];
        if (document.documentElement.scrollWidth > innerWidth)
          issues.push("overflow");
        const hero = document.querySelector("#home").getBoundingClientRect();
        for (const selector of [
          ".tricks",
          ".hero-copy",
          ".toolbar",
          ".brand",
          ".actions",
          ".affiliations",
        ]) {
          const rect = document.querySelector(selector).getBoundingClientRect();
          if (
            rect.left < 0 ||
            rect.right > innerWidth + 1 ||
            rect.bottom > hero.bottom + 1
          )
            issues.push(selector);
        }
        const rect = document
          .querySelector(".hero-copy")
          .getBoundingClientRect();
        const tap = document
          .querySelector(".robot-tap")
          .getBoundingClientRect();
        if (
          rect.right > tap.left &&
          rect.bottom > tap.top &&
          rect.left < tap.right &&
          rect.top < tap.bottom &&
          rect.right - tap.left > 50
        )
          issues.push("controls overlap");
        const slots = [...document.querySelectorAll("header .masthead > *")]
          .map((e) => e.getBoundingClientRect())
          .filter((r) => r.width > 0);
        if (slots.slice(1).some((s, i) => slots[i].right > s.left))
          issues.push("masthead overlap");
        return issues;
      });
      assert.deepEqual(problems, [], lang + " at " + width + "px " + problems);
      layouts.push({ lang, width });
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("button", { name: "Toggle color theme" }).click();
  assert.equal(await page.locator("html").getAttribute("data-theme"), "light");
  await page.getByRole("button", { name: "Moz2", exact: true }).click();
  await page.locator(".machine img").evaluate((i) => {
    i.loading = "eager";
    return i.decode();
  });
  assert.match(await page.locator(".machine img").getAttribute("src"), /moz2/);
  assert.match(
    await page.locator("#platform-story").innerText(),
    /camera streams/i,
  );
  await page.locator(".switch-machine").click();
  assert.match(await page.locator(".machine img").getAttribute("src"), /moz1/);
  await page.locator(".integration summary").click();
  assert.match(await page.locator(".integration p").innerText(), /isolated/);
  for (const [i, id] of [
    "hero-go2",
    "hero-perception",
    "simulation",
  ].entries()) {
    await page.locator(".showcase button").nth(i).click();
    assert.equal(
      await page.locator(".stills img").getAttribute("src"),
      "/images/" + id + ".webp",
    );
  }
  for (const [label, count] of [
    ["Robotics", 2],
    ["Systems", 2],
    ["Research", 3],
    ["All work", 4],
  ]) {
    await page.getByRole("button", { name: label, exact: true }).click();
    assert.equal(await page.locator("#projects article").count(), count);
  }
  const playback = [];
  const ids = ["navigation", "tracking", "simulation", "sport"];
  assert.equal(videos.length, 0);
  for (const [i, id] of ids.entries()) {
    await page.locator(".clip").nth(i).click();
    assert.equal(
      await page.locator(".poster img").getAttribute("src"),
      "/images/" + id + ".webp",
    );
    assert.ok(page.url().endsWith("#project-" + id));
    assert.match(
      await page.locator(".evidence a").first().getAttribute("href"),
      /github\.com\/syswonder\/.+\/pull\/\d+/,
    );
    await page.locator("#case summary").click();
    assert.ok(await page.locator("#case details[open]").count());
    await page
      .getByRole("button", {
        name: /Play demo .*?(On hardware|Simulation)\s*01:30/,
      })
      .click();
    const el = page.locator("video");
    await el.evaluate(async (v) => {
      v.muted = true;
      await v.play();
    });
    await page.waitForFunction(
      () => document.querySelector("video")?.currentTime > 0.35,
    );
    const result = await el.evaluate((v) => ({
      width: v.videoWidth,
      height: v.videoHeight,
      position: v.currentTime,
      duration: v.duration,
      error: v.error?.code || 0,
    }));
    assert.ok(
      result.width &&
        result.position > 0 &&
        Math.abs(result.duration - 90) < 1 &&
        !result.error,
    );
    await el.evaluate((v) => v.pause());
    playback.push({ id, ...result });
  }
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator(".poster").waitFor();
  assert.equal(
    await page.locator(".clip[aria-pressed=true] small").innerText(),
    "Robonix Skills · Go2",
  );
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  for (const [index, expected] of [
    [0, "16 cells"],
    [1, "Goal in known free space"],
    [2, "Planning failed"],
  ]) {
    if (index) await page.locator(".note button").nth(index).click();
    await page.locator(".map-panel button").click();
    assert.ok(
      (await page.locator(".map-status").innerText()).includes(expected),
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  assert.ok(await page.locator("header nav").isVisible());
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("header nav").isVisible(), false);
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("link", { name: "Contact", exact: true }).click();
  assert.equal(await page.locator("header nav").isVisible(), false);
  assert.ok(page.url().endsWith("#contact"));
  const broken = await page.evaluate(() =>
    [...document.querySelectorAll("a[href^='#']")]
      .map((a) => a.hash)
      .filter((hash) => !document.getElementById(hash.slice(1))),
  );
  assert.deepEqual(broken, []);
  assert.deepEqual(errors, []);
  await fs.writeFile(
    folder + "/results.json",
    JSON.stringify(
      { layouts, playback, initialVideoRequests: 0, errors },
      null,
      2,
    ),
  );
  console.log(
    "PASS ·",
    layouts.length,
    "layouts, both languages and themes, product views, filters, deep links, map states, mobile menu, 4 video decodes and playback",
  );
} finally {
  await browser.close();
}
