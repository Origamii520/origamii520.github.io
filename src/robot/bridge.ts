import type { Frame } from "./frame";
import type { createStage } from "./stage";
type Stage = ReturnType<typeof createStage>;
export type Job =
  | { kind: "init"; canvas: OffscreenCanvas }
  | { kind: "resize"; size: [number, number, number] }
  | { kind: "frame"; frame: Frame };

// The UI only sends joint targets and time. Keep one frame in flight, and
// drop superseded targets instead of replaying a backlog on slower devices.
export function openStage(
  canvas: HTMLCanvasElement,
  mainThread: boolean,
  onReady: () => void,
  onError: () => void,
): Stage {
  let disposed = false,
    painted = false,
    busy = false;
  let pending: Frame | undefined;
  let size: [number, number, number] | undefined;
  let worker: Worker | undefined;
  let local: Stage | undefined;

  const ready = () => {
    if (!painted && !disposed) {
      painted = true;
      onReady();
    }
  };
  const fail = () => {
    if (!disposed) onError();
  };
  const draw = (frame: Frame) => {
    if (disposed) return;
    if (local) {
      local.draw(frame);
      ready();
    } else if (!worker || busy) {
      pending = { ...frame };
    } else {
      busy = true;
      worker.postMessage({ kind: "frame", frame } satisfies Job);
    }
  };
  const flush = () => {
    const latest = pending;
    pending = undefined;
    if (latest) draw(latest);
  };

  if (
    !mainThread &&
    canvas.transferControlToOffscreen &&
    typeof Worker !== "undefined"
  ) {
    const surface = canvas.transferControlToOffscreen();
    worker = new Worker(new URL("./worker.ts", import.meta.url), {
      type: "module",
      name: "XQ",
    });
    worker.onerror = fail;
    worker.onmessage = ({ data }) => {
      if (data === "failed") {
        fail();
        return;
      }
      ready();
      busy = false;
      flush();
    };
    worker.postMessage({ kind: "init", canvas: surface } satisfies Job, [
      surface,
    ]);
  } else {
    import("./stage")
      .then(({ createStage }) => {
        if (disposed) return;
        const gl = canvas.getContext("webgl2", {
          antialias: true,
          alpha: true,
          powerPreference: "low-power",
        });
        if (!gl) {
          fail();
          return;
        }
        local = createStage(canvas, gl);
        if (size) local.resize(...size);
        flush();
      })
      .catch(fail);
  }

  return {
    draw,
    resize(...next) {
      if (size && size.every((n, i) => n === next[i])) return;
      size = next;
      local?.resize(...size);
      worker?.postMessage({ kind: "resize", size } satisfies Job);
    },
    dispose() {
      disposed = true;
      worker?.terminate();
      local?.dispose();
    },
  };
}
