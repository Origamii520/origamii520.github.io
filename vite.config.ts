import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vite preloads the two modules of the main-thread fallback in parallel.
// Keep the worker self-contained to avoid a second round trip in the worker.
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
  worker: { format: "es" },
});
