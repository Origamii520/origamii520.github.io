import type { Frame } from "./frame";
import type { createStage } from "./stage";
type Stage = ReturnType<typeof createStage>;
export type RobotButton = HTMLButtonElement & { xqModule?: string };
export type Surface = HTMLCanvasElement & { prepared?: Worker | null };

export function launch(canvas: HTMLCanvasElement, url: string) {
  const worker = new Worker(url, { type: "module", name: "XQ" });
  try {
    const surface = canvas.transferControlToOffscreen();
    worker.postMessage({ kind: "init", canvas: surface } satisfies Job, [
      surface,
    ]);
    return worker;
  } catch (e) {
    worker.terminate();
    throw e;
  }
}

export type Job =
  | { kind: "init"; canvas: OffscreenCanvas }
  | { kind: "frame"; frame: Frame; size?: [number, number, number] };

// The UI only sends joint targets and time. Keep one frame in flight, and
// drop superseded targets instead of replaying a backlog on slower devices.
export function openStage(
  canvas: Surface,
  mainThread: boolean,
  onReady: () => void,
  onError: () => void,
): Stage {
  const url =
    (canvas.parentElement as RobotButton).xqModule ?? "/src/robot/worker.ts";
  let disposed = false,
    painted = false,
    busy = false;
  let pending: Frame | undefined;
  let size: [number, number, number] | undefined;
  let resized = false;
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
      if (resized && size) local.resize(...size);
      resized = false;
      local.draw(frame);
      ready();
    } else if (!worker || busy) {
      pending = { ...frame };
    } else {
      busy = true;
      worker.postMessage({
        kind: "frame",
        frame,
        size: resized ? size : undefined,
      } satisfies Job);
      resized = false;
    }
  };
  const flush = () => {
    const latest = pending;
    pending = undefined;
    if (latest) draw(latest);
  };

  if (
    !mainThread &&
    typeof canvas.transferControlToOffscreen === "function" &&
    typeof Worker !== "undefined"
  ) {
    if (canvas.prepared === null) throw Error("Worker setup failed");
    worker = canvas.prepared ?? launch(canvas, url);
    delete canvas.prepared;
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
  } else {
    import(/* @vite-ignore */ url)
      .then(({ createStage }: typeof import("./worker")) => {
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
        flush();
      })
      .catch(fail);
  }

  return {
    draw,
    resize(...next) {
      if (size && size.every((n, i) => n === next[i])) return;
      size = next;
      // A canvas resize clears its pixels. Resize and draw in the same
      // task to avoid presenting a transparent frame during the flight.
      resized = true;
    },
    dispose() {
      disposed = true;
      worker?.terminate();
      local?.dispose();
    },
  };
}
