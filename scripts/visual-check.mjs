import {
  openBrowser,
  home,
  folder,
  decodeImages,
  monitor,
  timeout,
} from "./browser.mjs";
import assert from "node:assert/strict";

const browser = await openBrowser();
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(Math.max(30000, timeout));
  const { errors } = monitor(page);
  for (const [width, height, lang, theme] of [
    [1440, 900, "zh", "light"],
    [1280, 800, "en", "dark"],
    [390, 844, "zh", "dark"],
    [390, 844, "en", "light"],
  ]) {
    const name = folder + "/" + width + "-" + lang + "-" + theme;
    await page.setViewportSize({ width, height });
    await page.clock.setFixedTime(
      new Date(2026, 11, 15, theme === "light" ? 10 : 21),
    );
    await page.goto(home, { waitUntil: "networkidle" });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    if ((await page.locator("html").getAttribute("lang")).slice(0, 2) !== lang)
      await page.locator(".locale").click();
    await decodeImages(page);
    await page.screenshot({ path: name + ".png" });
    await page.locator("#contributions").scrollIntoViewIfNeeded();
    await page.locator(".floor-plan").waitFor();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.screenshot({ path: name + "-page.png", fullPage: true });
    for (const selector of [
      "#experience",
      "#projects",
      "#contributions",
      "#research",
      "#about",
      "#contact",
    ]) {
      await page
        .locator(selector)
        .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
      await page.screenshot({ path: name + "-" + selector.slice(1) + ".png" });
    }
    await page.getByRole("button", { name: "Moz2", exact: true }).click();
    await decodeImages(page);
    await page
      .locator(".spirit-story")
      .screenshot({ path: name + "-moz2.png" });
  }
  assert.deepEqual(errors, []);
  console.log("PASS · desktop and mobile screenshot sets in", folder);
} finally {
  await browser.close();
}
