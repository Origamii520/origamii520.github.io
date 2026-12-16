import { createStage } from "./stage";
import type { Job } from "./bridge";

let stage: ReturnType<typeof createStage> | undefined;
const failed = () => self.postMessage("failed");

export { createStage };
if (typeof document === "undefined")
  self.onmessage = ({ data }: MessageEvent<Job>) => {
    try {
      if (data.kind === "init") {
        const { canvas } = data;
        const gl = canvas.getContext("webgl2", {
          antialias: true,
          alpha: true,
          powerPreference: "low-power",
        });
        if (!gl) return failed();
        canvas.addEventListener("webglcontextlost", failed);
        stage = createStage(canvas, gl);
      } else if (data.kind === "resize") {
        stage?.resize(...data.size);
      } else if (stage) {
        stage.draw(data.frame);
        self.postMessage("painted");
      }
    } catch {
      failed();
    }
  };
