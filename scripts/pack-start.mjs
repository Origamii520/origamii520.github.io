import { build } from "esbuild";
import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
  unlinkSync,
} from "node:fs";
import { gzipSync } from "node:zlib";
import { createRequire } from "node:module";
// The CommonJS SSR bundle and renderer must share the same hooks module.
const require = createRequire(import.meta.url);
const { renderToString } = require("preact-render-to-string");
const { createElement } = require("preact/compat");

// Render the actual component tree for Pages. The first response is self-contained
// for XQ, with all controls on the page before the interactive sections load.
const dir = ".local/build";
mkdirSync(dir, { recursive: true });
const server = dir + "/initial.cjs";
await build({
  entryPoints: ["src/App.tsx"],
  jsx: "automatic",
  bundle: true,
  platform: "node",
  format: "cjs",
  alias: { react: "preact/compat" },
  external: ["preact"],
  outfile: server,
  define: { "process.env.NODE_ENV": '"production"' },
});
const App = require("../" + server).default;
const app = renderToString(createElement(App, { snapshot: true })).replace(
  /<link rel="preload"[^>]*>/g,
  "",
);
unlinkSync(server);
async function bundle(name, define = {}) {
  const result = await build({
    entryPoints: ["src/" + name + ".ts"],
    write: false,
    bundle: true,
    format: "esm",
    target: "es2022",
    minify: true,
    legalComments: "none",
    define,
  });
  return result.outputFiles[0].text;
}
const worker = await bundle("robot/worker");
const prime = await bundle("robot/prime", {
  __XQ_SOURCE__: JSON.stringify(worker),
});
const controls = await bundle("robot/startup");
const interactions = await bundle("interactions");
const inline = (code) =>
  "<script>(()=>{" +
  code.replace(/<\\?\/script/gi, "<\\/script") +
  "})();document.currentScript.remove()</script>";
const target = "dist/index.html";
const template = read(target, "utf8");
const link = template.match(
  /<link rel="stylesheet" [^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/,
);
if (
  !link ||
  !app.includes('class="companion"') ||
  !app.includes('id="projects"')
)
  throw Error("Initial HTML incomplete");
const stylesheet = read("dist" + link[1], "utf8");
// Keep all below-fold image placeholders and section rules after the hero.
// Match the boundaries of the three blocks in main.css after Vite minifies
// them. If they ever move, fall back to the complete stylesheet.
const lower = stylesheet.indexOf("#experience{"),
  base = stylesheet.indexOf("@font-face");
const split = lower > 0 && base > lower && stylesheet.includes(".still-robot");
const priority = split ? stylesheet.slice(0, lower) : stylesheet;
const head =
  "<style>" +
  priority +
  "</style>" +
  (split
    ? '<style id="base-rules">' + stylesheet.slice(base) + "</style>"
    : "");
const detail = split
  ? "<style>" +
    stylesheet.slice(lower, base) +
    "</style>" +
    inline(
      'document.getElementById("base-rules").before(document.currentScript.previousElementSibling)',
    )
  : "";
const ready = app.replace(
  "</section>",
  () =>
    "</section>" +
    inline(prime) +
    inline(controls) +
    inline(interactions) +
    detail,
);
// Let the preload scanner queue the three responsive gallery views in
// parallel, even before their containers have arrived in the HTML stream.
const views = [
  ...app.matchAll(
    /<source type="image\/avif" srcset="([^"]+)" sizes="([^"]+)"/g,
  ),
];
const hints = views
  .map(
    ([, srcset, sizes]) =>
      '<link rel="preload" as="image" type="image/avif" imagesrcset="' +
      srcset +
      '" imagesizes="' +
      sizes +
      '" fetchpriority="low">',
  )
  .join("");
const page = template
  .replace(link[0], () => hints + head)
  .replace('<div id="root"></div>', () => '<div id="root">' + ready + "</div>");
if (page === template || !page.includes("data-motion"))
  throw Error("Missing application in index.html");
console.log(
  "Through hero DOM",
  gzipSync(page.slice(0, page.indexOf("</section>"))).length,
  "bytes. Through XQ",
  gzipSync(
    page.slice(0, page.indexOf(inline(controls)) + inline(controls).length),
  ).length,
  "bytes.",
);
write(target, page);
unlinkSync("dist" + link[1]);
console.log(
  "First response (gzipped)",
  gzipSync(page).length,
  "bytes including",
  gzipSync(prime + controls).length,
  "bytes of XQ controls and renderer",
);
