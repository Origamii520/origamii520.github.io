import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Split the renderer and geometry for both the worker and the compatibility
// path. Only one of these two entry points is requested by a browser.
function manualChunks(id: string) {
  if (id.endsWith("/three/build/three.core.js")) return "three-core";
}
export default defineConfig({
  plugins: [
    react(),
    {
      name: "portfolio-licenses",
      generateBundle() {
        const packages = [
          "react",
          "react-dom",
          "scheduler",
          "three",
          "lucide-react",
          "@fontsource-variable/manrope",
          "@fontsource/instrument-serif",
        ];
        const source = packages
          .map(
            (name) =>
              name +
              "\n" +
              readFileSync("node_modules/" + name + "/LICENSE", "utf8"),
          )
          .join("\n\n");
        this.emitFile({ type: "asset", fileName: "licenses.txt", source });
      },
    },
  ],
  base: "/",
  build: { rollupOptions: { output: { manualChunks } } },
  worker: { format: "es", rollupOptions: { output: { manualChunks } } },
});
