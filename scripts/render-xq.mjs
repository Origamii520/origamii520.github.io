// Re-render the first-paint preview and non-WebGL poses from the same rig
// as the live companion. This is an offline asset task, outside the build.
import { build } from "esbuild";
import { writeFile } from "node:fs/promises";
import { openBrowser, isWebkit } from "./browser.mjs";

if (isWebkit) throw Error("Use Chromium for the WebP encoder");
const js = await build({
  stdin: {
    contents: `
    export { createStage } from "./src/robot/stage";
    export { still } from "./src/robot/frame";
  `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: "iife",
  globalName: "XQ",
});
const browser = await openBrowser();
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: js.outputFiles[0].text });
  const images = await page.evaluate(() => {
    const { createStage, still } = window.XQ;
    const source = document.createElement("canvas");
    const gl = source.getContext("webgl2", { antialias: true, alpha: true });
    if (!gl) throw Error("WebGL 2 unavailable");
    const stage = createStage(source, gl);
    const out = document.createElement("canvas");
    const ctx = out.getContext("2d");
    const images = {};
    function render(path, frame, preview = false) {
      out.width = preview ? 212 : 1160;
      out.height = preview ? 155 : 846;
      stage.resize(out.width, out.height, preview ? 4 : 2);
      stage.draw(frame);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source, 0, 0, out.width, out.height);
      if (preview) {
        // Four alpha bits are enough for the tiny contact shadow and
        // keep this in Vite's 4 KiB inline budget at the original size.
        const pixels = ctx.getImageData(0, 0, out.width, out.height);
        const p = pixels.data;
        for (let i = 3; i < p.length; i += 4) p[i] = Math.round(p[i] / 17) * 17;
        ctx.putImageData(pixels, 0, 0);
      }
      const data = out.toDataURL("image/webp", preview ? 0.54 : 0.87);
      if (!data.startsWith("data:image/webp;base64,"))
        throw Error("WebP unavailable");
      images[path] = data.split(",")[1];
    }
    for (const dark of [false, true]) {
      for (const action of [null, "wave", "heart", "bow"]) {
        const name = action
          ? (dark ? "dark-" : "") + action
          : dark
            ? "dark"
            : "still";
        render("public/images/xq/" + name + ".webp", {
          ...still,
          action,
          dark,
          progress: action === null ? 0 : action === "wave" ? 0.26 : 0.5,
        });
      }
    }
    render("src/images/xq-preview.webp", still, true);
    if (images["src/images/xq-preview.webp"].length > 5456)
      throw Error("Preview exceeds the inline budget");
    stage.dispose();
    return images;
  });
  for (const [file, data] of Object.entries(images)) {
    const bytes = Buffer.from(data, "base64");
    await writeFile(file, bytes);
    console.log(file, bytes.length);
  }
} finally {
  await browser.close();
}
