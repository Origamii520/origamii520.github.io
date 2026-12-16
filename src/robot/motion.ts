import { still, type Trick } from "./frame";
import { openStage } from "./bridge";
import type { View } from "./flight";

const durations = { wave: 2.15, bow: 1.83, heart: 2.33 };
const clamp = (x: number) => Math.max(-1, Math.min(1, x));
const damp = (current: number, target: number, rate: number, dt: number) =>
  Math.abs(target - current) < 0.001
    ? target
    : current + (target - current) * (1 - Math.exp(-rate * dt));
const joints = [
  "gazeX",
  "gazeY",
  "turn",
  "left",
  "right",
  "pointX",
  "pointY",
  "bank",
] as const;

export function animate(
  canvas: HTMLCanvasElement,
  view: View,
  dark: boolean,
  mainThread: boolean,
  onReady: () => void,
  onError: () => void,
  onFinish: () => void,
) {
  let firstFrame = false;
  const stage = openStage(
    canvas,
    mainThread,
    () => {
      firstFrame = true;
      last = 0;
      onReady();
      request();
    },
    onError,
  );
  const frame = { ...still, dark, lift: view.lift, bank: view.bank };
  const goal = { ...frame };
  let last = 0,
    raf = 0,
    timer = 0,
    homeTimer = 0,
    pending: Trick | null = null,
    returning = false;
  let resolution = 1,
    slowFrames = 0,
    fastFrames = 0,
    compact = view.docked,
    previousSize = 0;
  let cursor: { x: number; y: number } | undefined;

  function stop() {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    raf = 0;
    last = 0;
  }

  function request() {
    clearTimeout(timer);
    if (!raf && !document.hidden) raf = requestAnimationFrame(draw);
  }

  function draw(now: number) {
    raf = 0;
    // A gesture selected during GL setup should still run from its first pose.
    if (!firstFrame) {
      stage.draw(frame);
      return;
    }
    const moving =
      !!frame.action ||
      frame.lift !== view.lift ||
      joints.some((key) => frame[key] !== goal[key]);
    if (last && !moving && !view.docked && now - last < 32) {
      request();
      return;
    }
    const elapsed = now - last;
    // Base resolution changes on sustained frame pressure. Slowing down
    // between blinks should never count as missed interactive frames.
    if (last && moving && elapsed < 180 && !compact) {
      if (elapsed > 26) {
        slowFrames += Math.min(4, elapsed / 20);
        fastFrames = 0;
      } else {
        slowFrames = Math.max(0, slowFrames - 1);
        fastFrames++;
      }
      if (slowFrames >= 7 && resolution > 0.52) {
        resolution = Math.max(0.52, resolution * 0.76);
        slowFrames = 0;
        scaleCanvas();
      } else if (fastFrames >= 160 && resolution < 1) {
        resolution = Math.min(1, resolution + 0.1);
        fastFrames = 0;
        scaleCanvas();
      }
    }
    const dt = last ? Math.min(0.05, elapsed / 1000) : 0.016;
    last = now;
    // Filtering in seconds keeps the same response on 60 and 120 Hz displays.
    for (const key of joints) {
      const rate =
        key === "left" || key === "right"
          ? 12
          : key === "turn"
            ? goal.turn
              ? 23
              : 10
            : key === "bank"
              ? 13
              : 16;
      frame[key] = damp(frame[key], goal[key], rate, dt);
    }
    frame.lift = view.lift;
    frame.seconds += dt;
    if (frame.action) {
      frame.progress += dt / durations[frame.action];
      // Blend out from the current pose, even mid-wave. Jumping to the final
      // part of a gesture would change the direction of the wrist instantly.
      if (cursor && !pending && frame.progress > 0.16) returning = true;
      if (returning) frame.release += dt / 0.19;
      if (frame.progress >= 1 || frame.release >= 1) {
        returning = false;
        frame.action = pending;
        pending = null;
        frame.progress = frame.release = 0;
        if (!frame.action) onFinish();
      }
    }
    stage.draw(frame);
    if (moving) request();
    else if (view.docked) {
      // A settled mini is a retained frame, with no timer or GPU work.
      last = 0;
    } else if (frame.seconds < 3.2) request();
    else {
      frame.seconds = 0;
      last = 0;
      timer = window.setTimeout(request, 4300);
    }
  }

  function visibility() {
    if (document.hidden) stop();
    else request();
  }
  function scaleCanvas() {
    // Two sizes with hysteresis avoid reallocating the WebGL surface for
    // every scroll pixel. Supersample the small model for a clear face.
    const h = compact ? view.mini : view.full;
    if (!h) return;
    const w = h * (740 / 540);
    previousSize = h;
    stage.resize(
      w,
      h,
      compact
        ? Math.max(2.25, Math.min(devicePixelRatio, 3))
        : Math.min(Math.max(devicePixelRatio, 1.36), 2, 1360 / w) * resolution,
    );
  }

  function rest() {
    clearTimeout(homeTimer);
    cursor = undefined;
    goal.left = goal.right = goal.gazeX = goal.gazeY = 0;
    request();
  }
  function project() {
    if (!cursor || !view.height) return;
    const scale = 4.9 / view.height;
    const x = (cursor.x - view.x) * scale;
    const y = 1.98 + (view.y - cursor.y) * scale;
    goal.gazeX = clamp(x / (2.9 + 5 * view.lift));
    goal.gazeY = clamp((y - 3.15) / (2.4 + 5 * view.lift));
    // Limit the reach around the shoulder plane, preserving the direction
    // even for a target at the opposite end of a wide desktop.
    const reach = 7 / Math.max(7, Math.abs(x), Math.abs(y - 2.34));
    goal.pointX = x * reach;
    goal.pointY = 2.34 + (y - 2.34) * reach;
    const right = x > 0.28 || (x > -0.28 && goal.right > 0);
    const overFace = Math.abs(x) < 0.86 && y > 2.6 && y < 4.25;
    goal.left = right || overFace ? 0 : 1;
    goal.right = right && !overFace ? 1 : 0;
  }

  scaleCanvas();
  stage.draw(frame);
  document.addEventListener("visibilitychange", visibility);
  return {
    layout() {
      compact = view.height <= view.mini * (compact ? 1.4 : 1.18);
      const resized = previousSize !== (compact ? view.mini : view.full);
      if (resized) scaleCanvas();
      goal.bank = view.bank;
      if (cursor) project();
      if (
        cursor ||
        goal.bank !== frame.bank ||
        view.lift !== frame.lift ||
        resized
      )
        request();
    },
    point(x: number, y: number, touch: boolean, down: boolean) {
      cursor = { x, y };
      if (frame.action && !pending && down) returning = true;
      project();
      clearTimeout(homeTimer);
      homeTimer = window.setTimeout(rest, touch ? 1800 : 2450);
      request();
    },
    rest,
    play(action: Trick | null) {
      if (!action && frame.action === null) return;
      if (frame.action) {
        pending = action;
        returning = true;
      } else {
        frame.action = action;
        frame.progress = 0;
      }
      rest();
    },
    turn(value: number) {
      // Use the shortest route home, including after multiple full turns.
      if (!value)
        frame.turn = Math.atan2(Math.sin(frame.turn), Math.cos(frame.turn));
      goal.turn = value;
      rest();
    },
    theme(night: boolean) {
      frame.dark = night;
      request();
    },
    dispose() {
      stop();
      clearTimeout(homeTimer);
      document.removeEventListener("visibilitychange", visibility);
      stage.dispose();
    },
  };
}
