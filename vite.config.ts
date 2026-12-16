import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  resolve: { alias: { "react-dom": "preact/compat", react: "preact/compat" } },
  plugins: [
    react(),
    {
      name: "portfolio-licenses",
      generateBundle() {
        const packages = [
          "preact",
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
  define: { __STREAMS__: readFileSync(".local/streams.json", "utf8") },
  worker: { format: "es" },
});
