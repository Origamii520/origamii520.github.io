import { feedback } from "./feedback";

// The document remains the scroll container, so the address bar, focus,
// fragment navigation, history restoration and assistive tools stay native.
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const passive = { passive: true, capture: true };
const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, n));

function scrolling() {
  const root = document.documentElement;
  const maximum = () => Math.max(0, root.scrollHeight - root.clientHeight);
  const excluded = (target: EventTarget | null) =>
    reduce.matches ||
    document.fullscreenElement ||
    (window.visualViewport?.scale ?? 1) !== 1 ||
    (target instanceof Element &&
      target.closest(
        "dialog,video,textarea,select,input,[contenteditable],.draw-plan",
      ));

  let raf = 0,
    timer = 0,
    origin = 0,
    expected = 0;
  let native = false,
    touching = false,
    previous = 0,
    previousTime = 0,
    speed = 0;
  let preciseAt = -Infinity,
    lastWheel = -Infinity;
  let position = 0,
    target = 0,
    velocity = 0,
    time = 0;
  let considerLanding = false,
    anchor: number | undefined,
    limit = 0;

  function cancel() {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    raf = 0;
    native = touching = considerLanding = false;
    anchor = undefined;
  }
  function interrupted() {
    // An external scroll (e.g. a browser Back operation) wins immediately.
    return (
      reduce.matches || document.hidden || Math.abs(scrollY - expected) > 1.25
    );
  }
  function move(y: number) {
    expected = y;
    window.scrollTo({ top: y, behavior: "instant" });
  }

  // Align only near the edge approached by this gesture. Never pull the
  // reader back to a heading they just left, or across a long section.
  function nearby(destination: number) {
    if (
      reduce.matches ||
      touching ||
      document.hidden ||
      document.fullscreenElement ||
      Math.abs(destination - origin) < 12
    )
      return;
    const y = scrollY,
      max = maximum(),
      range = Math.min(48, innerHeight * 0.056);
    if (y < 0 || y > max) return;
    const bar = document
      .querySelector("header")!
      .getBoundingClientRect().height;
    let gap = Infinity;
    for (const el of document.querySelectorAll<HTMLElement>(
      "main > section[id],#robonix",
    )) {
      const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
      const at = clamp(
        Math.round(el.getBoundingClientRect().top + y - bar - margin),
        0,
        max,
      );
      if (
        Math.abs(at - destination) < Math.abs(gap) &&
        Math.abs(origin - at) > range + 4
      )
        gap = at - destination;
    }
    const passed = gap * (destination - origin) < 0;
    if (Math.abs(gap) <= range * (passed ? 0.68 : 1)) return destination + gap;
  }

  // Same integrator for a notch and the end of an approach. The spring
  // keeps its velocity when a nearby heading becomes the destination.
  function glide(now: number) {
    if (interrupted()) return cancel();
    if (
      considerLanding &&
      now - lastWheel >= 68 &&
      Math.abs(position - target) < 62 &&
      Math.abs(velocity) < 1.1
    ) {
      considerLanding = false;
      anchor = nearby(target);
    }
    const dt = clamp(now - time, 2, 42);
    time = now;
    const to = anchor ?? target;
    // Critical damping for free scrolling, a few pixels of rebound for
    // headings. Integrate analytically so 60 and 120 Hz cover equal ground.
    const rate = anchor === undefined ? 0.029 : 0.021;
    const frequency = anchor === undefined ? 0 : 0.019;
    const error = position - to,
      slope = velocity + rate * error;
    const decay = Math.exp(-rate * dt);
    const c = frequency ? Math.cos(frequency * dt) : 1;
    const s = frequency ? Math.sin(frequency * dt) / frequency : dt;
    position = to + decay * (error * c + slope * s);
    velocity =
      decay *
      (velocity * c - (rate * slope + frequency * frequency * error) * s);
    if (
      (Math.abs(to - position) < 0.6 && Math.abs(velocity) < 0.022) ||
      position < 0 ||
      position > limit
    ) {
      move(to);
      raf = 0;
      return;
    }
    move(position);
    raf = requestAnimationFrame(glide);
  }
  function start(now: number) {
    cancel();
    origin = expected = target = position = scrollY;
    velocity = 0;
    time = now - 8;
    limit = maximum();
    raf = requestAnimationFrame(glide);
  }
  function push(delta: number, now: number) {
    if (!raf || delta * (target - position) < 0 || interrupted()) start(now);
    lastWheel = now;
    considerLanding = true;
    anchor = undefined;
    const lag = Math.max(Math.abs(delta), innerHeight * 0.82);
    target = clamp(
      target + delta,
      Math.max(0, position - lag),
      Math.min(limit, position + lag),
    );
    velocity += (target - position) * 0.002;
    velocity =
      Math.sign(delta) *
      Math.min(Math.abs(velocity), Math.abs(target - position) * 0.029);
  }
  function beginNative() {
    cancel();
    native = true;
    previous = origin = scrollY;
    previousTime = performance.now();
    speed = 0;
  }
  function afterNative() {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      native = false;
      const at = nearby(scrollY);
      if (at !== undefined && Math.abs(at - scrollY) >= 1) {
        start(performance.now());
        anchor = at;
      }
    }, 92);
  }
  function wheel(event: WheelEvent) {
    if (
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey ||
      !event.deltaY ||
      Math.abs(event.deltaX) >= Math.abs(event.deltaY) ||
      excluded(event.target)
    )
      return cancel();
    const now = performance.now(),
      mode = event.deltaMode,
      amount = Math.abs(event.deltaY);
    // Preserve native trackpad acceleration and momentum, including the
    // occasional large integral delta in a stream of small precise ones.
    const notch =
      mode !== 0 ||
      (!event.deltaX &&
        Number.isInteger(amount) &&
        amount >= 40 &&
        (amount % 10 === 0 || amount % 53 === 0) &&
        now - preciseAt > 160);
    if (!notch || !event.cancelable) {
      preciseAt = now;
      if (!native || now - lastWheel > 170) beginNative();
      lastWheel = now;
      afterNative();
      return;
    }
    const step =
      event.deltaY * (mode === 1 ? 17 : mode === 2 ? innerHeight * 0.9 : 1);
    if (
      (step < 0 && scrollY <= 0) ||
      (step > 0 && scrollY >= (raf ? limit : maximum()))
    )
      return cancel();
    event.preventDefault();
    push(step, now);
  }

  window.addEventListener("wheel", wheel, { passive: false });
  window.addEventListener(
    "scroll",
    () => {
      if (!native) return;
      const now = performance.now();
      if (touching && now > previousTime) {
        speed = (scrollY - previous) / (now - previousTime);
        previousTime = now;
        previous = scrollY;
      }
      if (!touching) afterNative();
    },
    { passive: true },
  );
  window.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length !== 1 || excluded(e.target)) return cancel();
      beginNative();
      touching = true;
    },
    passive,
  );
  window.addEventListener(
    "touchend",
    () => {
      if (!touching) return;
      touching = false;
      const y = scrollY;
      // Supply only a tiny tail when the browser has supplied none. Native
      // momentum will dispatch scroll and replace this timer before it fires.
      if (
        Math.abs(y - origin) > 12 &&
        performance.now() - previousTime < 52 &&
        Math.abs(speed) > 0.12
      ) {
        timer = window.setTimeout(() => {
          if (native && Math.abs(scrollY - y) < 1 && y > 0 && y < maximum()) {
            const from = origin;
            push(clamp(speed * 36, -19, 19), performance.now());
            origin = from;
          } else afterNative();
        }, 45);
      } else afterNative();
    },
    passive,
  );
  for (const name of [
    "touchcancel",
    "pointerdown",
    "keydown",
    "pagehide",
    "hashchange",
    "popstate",
    "blur",
  ])
    window.addEventListener(name, cancel, { passive: true });
  document.addEventListener("visibilitychange", cancel);
  reduce.addEventListener("change", cancel);
}

scrolling();
feedback(reduce);
