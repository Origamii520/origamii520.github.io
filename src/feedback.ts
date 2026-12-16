// Use the independent scale channel so existing hover transforms, video
// geometry and XQ's absolute screen position are never overwritten.
export function feedback(reduce: MediaQueryList) {
  let held:
    | {
        el: HTMLElement;
        animation: Animation;
        depth: number;
        pointer: number;
        x: number;
        y: number;
      }
    | undefined;
  const bounce = new WeakMap<HTMLElement, Animation>();
  function release(cancelled = false) {
    if (!held) return;
    const { el, animation, depth } = held;
    held = undefined;
    const pressure = animation.effect?.getComputedTiming().progress ?? 0;
    animation.cancel();
    if (reduce.matches || !el.isConnected || document.hidden) return;
    const frames: Keyframe[] = [{ scale: 1 - depth * pressure }];
    if (!cancelled) {
      // Even a down/up delivered in one frame has a perceptible press.
      if (pressure < 0.94) frames.push({ scale: 1 - depth, offset: 0.16 });
      frames.push(
        { scale: 1 + depth * 0.31, offset: 0.56 },
        { scale: 1 - depth * 0.065, offset: 0.82 },
      );
    }
    frames.push({ scale: 1 });
    bounce.set(
      el,
      el.animate(frames, {
        duration: cancelled ? 98 : 262,
        easing: "cubic-bezier(.23,.46,.4,1)",
      }),
    );
  }
  function press(target: EventTarget | null, pointer = -1, x = 0, y = 0) {
    if (reduce.matches || !(target instanceof Element)) return;
    const button = target.closest<HTMLElement>(
      "a[href], button, summary, [role=button]",
    );
    if (!button || button.matches(":disabled,[aria-disabled=true]")) return;
    const robot = button.matches(".robot-tap");
    const el = robot
      ? button.querySelector<HTMLElement>("canvas.ready, img:not([hidden])")
      : button;
    if (!el?.animate) return;
    release(true);
    const depth = robot
      ? 0.052
      : Math.min(0.065, 4 / Math.max(1, el.offsetWidth));
    bounce.get(el)?.cancel();
    const animation = el.animate([{ scale: 1 }, { scale: 1 - depth }], {
      duration: 74,
      fill: "forwards",
      easing: "cubic-bezier(.22,.7,.35,1)",
    });
    held = { el, animation, depth, pointer, x, y };
  }
  const options = { passive: true, capture: true };
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (e.isPrimary && !e.button)
        press(e.target, e.pointerId, e.clientX, e.clientY);
    },
    options,
  );
  window.addEventListener(
    "pointermove",
    (e) => {
      if (
        held &&
        held.pointer === e.pointerId &&
        Math.hypot(e.clientX - held.x, e.clientY - held.y) > 10
      )
        release(true);
    },
    options,
  );
  window.addEventListener(
    "pointerup",
    (e) => {
      if (e.pointerId === held?.pointer) release();
    },
    options,
  );
  window.addEventListener(
    "pointercancel",
    (e) => {
      if (e.pointerId === held?.pointer) release(true);
    },
    options,
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (!e.repeat && (e.key === "Enter" || e.key === " ")) press(e.target);
    },
    options,
  );
  window.addEventListener(
    "keyup",
    (e) => {
      if (held?.pointer === -1 && (e.key === "Enter" || e.key === " "))
        release();
    },
    options,
  );
  window.addEventListener("blur", () => release(true));
  document.addEventListener("visibilitychange", () => release(true));
  reduce.addEventListener("change", () => release(true));
}
