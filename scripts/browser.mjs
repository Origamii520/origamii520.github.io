import { chromium, webkit } from "playwright";
import fs from "node:fs/promises";

export const home = process.argv[2] || "http://127.0.0.1:4173/";
// Remote video buffering can exceed the local preview's time budget.
export const timeout = home.startsWith("https://") ? 90_000 : 12_000;
export const isWebkit = process.env.PORTFOLIO_BROWSER === "webkit";
export const folder = ".local/qa/" + (isWebkit ? "webkit" : "chromium");

export async function openBrowser() {
  await fs.mkdir(folder, { recursive: true });
  if (isWebkit) return webkit.launch({ headless: true });
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  return chromium.launch({
    headless: true,
    executablePath,
    channel: executablePath ? undefined : process.env.PORTFOLIO_CHANNEL,
    args:
      process.env.PORTFOLIO_GPU === "metal"
        ? ["--use-gl=angle", "--use-angle=metal", "--enable-gpu"]
        : [],
  });
}

export function monitor(page) {
  const errors = [],
    videos = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  page.on("request", (r) => {
    if (r.url().includes("/videos/")) videos.push(r.url());
  });
  return { errors, videos };
}

export async function decodeImages(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      Array.from(document.images, async (img) => {
        if (img.hidden && !img.hasAttribute("src")) return;
        img.loading = "eager";
        await img.decode();
        if (!img.naturalWidth) throw Error(img.src);
      }),
    );
  });
}
