import { launch, type RobotButton, type Surface } from "./bridge";
declare const __XQ_SOURCE__: string;

// This small inline script arrives before the interaction code. Start GL
// setup during that download. No layout or WebGL work runs on the UI thread.
const tap = document.querySelector<RobotButton>(".robot-tap")!;
const canvas = tap.querySelector<Surface>("canvas")!;
const url = (tap.xqModule = URL.createObjectURL(
  new Blob([__XQ_SOURCE__], { type: "application/javascript" }),
));
if (
  typeof canvas.transferControlToOffscreen === "function" &&
  typeof Worker !== "undefined" &&
  !matchMedia("(prefers-reduced-motion: reduce)").matches
) {
  try {
    const worker = (canvas.prepared = launch(canvas, url));
    // The worker cannot paint until the controller sends the first frame.
    // Preserve any earlier initialization failure for the regular fallback.
    worker.onerror = worker.onmessage = () => {
      worker.terminate();
      canvas.prepared = null;
    };
  } catch {
    canvas.prepared = null;
  }
}
