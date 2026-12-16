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
  "leftAim",
  "rightAim",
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
  const drive = { ...frame };
  let last = 0,
    raf = 0,
    timer = 0,
    compactTimer = 0,
    homeTimer = 0,
    pending: Trick | null = null,
    returning = false;
  let resolution = 1,
    slowFrames = 0,
    fastFrames = 0,
    compact = view.docked,
    previousSize = 0;
  let rightHand = false;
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
    if (last && moving && elapsed < 180 && !compact && !view.lift) {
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
    const dt = last ? Math.max(0.001, Math.min(0.05, elapsed / 1000)) : 0.016;
    last = now;
    // Direct manipulation gets a fast response. A two-stage arm drive
    // eases into each swing and caps angular speed on sudden target jumps.
    for (const key of joints) {
      if (
        key === "turn" ||
        key === "bank" ||
        key === "gazeX" ||
        key === "gazeY"
      ) {
        const rate =
          key === "turn" ? (goal.turn ? 23 : 10) : key === "bank" ? 16 : 19;
        frame[key] = damp(frame[key], goal[key], rate, dt);
      } else {
        const aiming = key === "leftAim" || key === "rightAim";
        const rate = aiming ? 31 : 24;
        drive[key] = damp(drive[key], goal[key], rate, dt);
        const next = damp(frame[key], drive[key], rate, dt);
        const step = next - frame[key];
        frame[key] =
          aiming && Math.abs(step) > dt * 11
            ? frame[key] + Math.sign(step) * dt * 11
            : next;
      }
    }
    frame.lift = view.lift;
    frame.seconds += dt;
    if (frame.action) {
      frame.progress += dt / durations[frame.action];
      // Blend out from the current pose, even mid-wave. Jumping to the final
      // part of a gesture would change the direction of the wrist instantly.
      if ((goal.left || goal.right) && !pending && frame.progress > 0.16)
        returning = true;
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
    // Supersample the small model for a clear face.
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
    // A soft quiet zone covers the face and torso, at every display size.
    // Hysteresis keeps a target directly above the head on the same side.
    const distance =
      Math.hypot(x, Math.max(0, Math.abs(y - 2.06) - 1.03)) /
      (1 + 0.42 * view.lift);
    const quiet = frame.action ? 1.62 : 1.26;
    const u = Math.min(1, Math.max(0, (distance - quiet) / 0.22));
    const reach = u * u * (3 - 2 * u);
    if (Math.abs(x) > 0.36) rightHand = x > 0;
    goal.left = rightHand ? 0 : reach;
    goal.right = rightHand ? reach : 0;
    if (reach) {
      // Each arm keeps its last elevation while lowering. Crossing from
      // left to right cannot swing the trailing arm through the new target.
      const aim = Math.atan2(y - 2.34, Math.max(0.42, Math.abs(x) - 0.66));
      const key = rightHand ? "rightAim" : "leftAim";
      goal[key] = Math.max(-1.21, Math.min(1.13, aim));
    }
  }

  scaleCanvas();
  stage.draw(frame);
  document.addEventListener("visibilitychange", visibility);
  return {
    layout() {
      // Keep the full surface throughout the flight, even when the scroll
      // briefly reverses at the dock. Downsize only after a quiet landing.
      if (!view.docked) {
        if (compactTimer) clearTimeout(compactTimer);
        compactTimer = 0;
        if (view.height > view.mini * 1.04) compact = false;
      } else if (!compact && !compactTimer) {
        compactTimer = window.setTimeout(() => {
          compactTimer = 0;
          compact = true;
          scaleCanvas();
          request();
        }, 800);
      }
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
      project();
      if (frame.action && !pending && down && (goal.left || goal.right))
        returning = true;
      clearTimeout(homeTimer);
      homeTimer = window.setTimeout(rest, touch ? 1800 : 2450);
      request();
    },
    rest,
    play(action: Trick | null) {
      if (frame.action === action && !returning) return;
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
      clearTimeout(compactTimer);
      clearTimeout(homeTimer);
      document.removeEventListener("visibilitychange", visibility);
      stage.dispose();
    },
  };
}
