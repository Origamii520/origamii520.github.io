import { still, type Trick } from "./frame";
import { openStage } from "./bridge";

const durations = { wave: 2.15, bow: 1.83, heart: 2.33 };
const clamp = (x: number) => Math.max(-1, Math.min(1, x));
const damp = (current: number, target: number, rate: number, dt: number) =>
  Math.abs(target - current) < 0.001
    ? target
    : current + (target - current) * (1 - Math.exp(-rate * dt));

export function animate(
  canvas: HTMLCanvasElement,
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
  const hero = canvas.closest<HTMLElement>("#home")!;
  const frame = { ...still, dark };
  const goal = { ...frame };
  let active = true,
    last = 0,
    raf = 0,
    timer = 0,
    homeTimer = 0,
    pending: Trick | null = null,
    returning = false;
  let resolution = 1,
    slowFrames = 0,
    fastFrames = 0;
  let rect = canvas.getBoundingClientRect();

  function stop() {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    raf = 0;
    last = 0;
  }

  function request() {
    clearTimeout(timer);
    if (!raf && active && !document.hidden) raf = requestAnimationFrame(draw);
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
      goal.left ||
      goal.right ||
      frame.left ||
      frame.right ||
      frame.gazeX !== goal.gazeX ||
      frame.gazeY !== goal.gazeY ||
      goal.turn !== frame.turn;
    if (last && !moving && now - last < 32) {
      request();
      return;
    }
    const elapsed = now - last;
    // Sustained frame pressure is a better signal than the browser name.
    // Adapt the backing store only, preserving the CSS size and hit targets.
    if (last && moving && elapsed < 180) {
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
    for (const key of [
      "gazeX",
      "gazeY",
      "turn",
      "left",
      "right",
      "pointX",
      "pointY",
    ] as const) {
      const rate =
        key === "left" || key === "right" ? 12 : key === "turn" ? 21 : 16;
      frame[key] = damp(frame[key], goal[key], rate, dt);
    }
    frame.seconds += dt;
    if (frame.action) {
      frame.progress += ((returning ? 3.6 : 1) * dt) / durations[frame.action];
      if (frame.progress >= 1) {
        returning = false;
        frame.action = pending;
        pending = null;
        frame.progress = 0;
        if (!frame.action) onFinish();
      }
    }
    stage.draw(frame);
    if (moving || frame.seconds < 3.2) request();
    else {
      // Let the GPU rest between blinks. No animation loop runs off screen.
      frame.seconds = 0;
      last = 0;
      timer = window.setTimeout(request, 4300);
    }
  }

  function visibility() {
    if (document.hidden || !active) stop();
    else request();
  }
  function scaleCanvas() {
    if (rect.width && rect.height)
      stage.resize(
        rect.width,
        rect.height,
        Math.min(Math.max(devicePixelRatio, 1.36), 2, 1360 / rect.width) *
          resolution,
      );
  }
  function resize() {
    rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    scaleCanvas();
    if (active && !document.hidden) stage.draw(frame);
  }
  function rest() {
    goal.left = goal.right = goal.gazeX = goal.gazeY = 0;
    request();
  }
  function track(e: PointerEvent) {
    if (!active || !e.isPrimary || goal.turn !== 0 || e.buttons > 1) return;
    if (e.type === "pointermove" && e.pointerType === "touch") return;
    if (e.target instanceof Element && e.target.closest(".tricks")) return;
    if (e.buttons && e.type === "pointermove") return;
    // Project the pointer onto the plane through the shoulders. The world
    // height follows the fixed camera, including on narrow phone screens.
    if (!rect.height) return;
    const scale = 4.9 / rect.height;
    const x = (e.clientX - rect.left - rect.width / 2) * scale;
    const y = 1.98 + (rect.top + rect.height / 2 - e.clientY) * scale;
    goal.gazeX = clamp(x / 2.9);
    goal.gazeY = clamp((y - 3.15) / 2.4);
    goal.pointX = Math.max(-7, Math.min(7, x));
    goal.pointY = y;
    // Hysteresis keeps small movements around the centre from swapping hands.
    const right = x > 0.28 || (x > -0.28 && goal.right > 0);
    const overFace = Math.abs(x) < 0.86 && y > 2.6;
    goal.left = right || overFace ? 0 : 1;
    goal.right = right && !overFace ? 1 : 0;
    clearTimeout(homeTimer);
    homeTimer = window.setTimeout(
      rest,
      e.pointerType === "touch" ? 1800 : 2700,
    );
    request();
  }
  const observer = new IntersectionObserver((entries) => {
    active = entries[entries.length - 1].isIntersecting;
    if (active) rect = canvas.getBoundingClientRect();
    visibility();
  });
  const sizes = new ResizeObserver(resize);
  resize();
  sizes.observe(canvas);
  observer.observe(canvas);
  document.addEventListener("visibilitychange", visibility);
  const measure = () => {
    if (active) rect = canvas.getBoundingClientRect();
  };
  const leave = (e: PointerEvent) => {
    if (e.pointerType !== "touch") rest();
  };
  window.addEventListener("scroll", measure, { passive: true });
  hero.addEventListener("pointermove", track, { passive: true });
  hero.addEventListener("pointerdown", track, { passive: true });
  hero.addEventListener("pointerleave", leave);
  return {
    play(action: Trick | null) {
      // If the visitor chooses another gesture mid-movement, finish the
      // return stroke first. This avoids snapping between poses.
      if (!action && frame.action === null) return;
      if (frame.action) {
        pending = action;
        returning = true;
        if (frame.progress < 0.26)
          frame.progress = 1 - (frame.progress / 0.26) * 0.29;
        else frame.progress = Math.max(0.71, frame.progress);
      } else {
        frame.action = action;
        frame.progress = 0;
      }
      rest();
    },
    turn(value: number) {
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
      sizes.disconnect();
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("scroll", measure);
      hero.removeEventListener("pointermove", track);
      hero.removeEventListener("pointerdown", track);
      hero.removeEventListener("pointerleave", leave);
      stage.dispose();
    },
  };
}
