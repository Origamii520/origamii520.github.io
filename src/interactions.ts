import { feedback } from "./feedback";

// The document remains the scroll container, so the address bar, focus,
// fragment navigation, history restoration and assistive tools stay native.
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const passive = { passive: true, capture: true };
const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, n));

function scrolling() {
  const root = document.documentElement;
  const frameTime = () =>
    Number(document.timeline.currentTime) || performance.now();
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
  let native: "pan" | "trackpad" | null = null;
  let touching = false,
    tail = 0,
    previous = 0,
    previousTime = 0,
    speed = 0;
  let preciseAt = -Infinity,
    lastWheel = -Infinity;
  let position = 0,
    target = 0,
    velocity = 0,
    time = 0;
  let landAt = Infinity,
    anchor: number | undefined,
    limit = 0;

  function cancel() {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    raf = 0;
    native = null;
    tail = 0;
    touching = false;
    landAt = Infinity;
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
  function nearby(destination: number, finger = false) {
    const distance = destination - origin;
    if (
      reduce.matches ||
      touching ||
      document.hidden ||
      document.fullscreenElement ||
      Math.abs(distance) < 26
    )
      return;
    const y = scrollY,
      max = maximum(),
      range = Math.min(
        finger ? 124 : 108,
        innerHeight * (finger ? 0.15 : 0.125),
        Math.abs(distance) * 0.85 + 8,
      );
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
        (at - origin) * Math.sign(distance) > 28
      )
        gap = at - destination;
    }
    // Give a heading more pull ahead of the reader than behind them.
    const passed = gap * distance < 0;
    if (Math.abs(gap) <= (passed ? Math.min(38, range * 0.4) : range))
      return destination + gap;
  }

  // Same integrator for a notch and the end of an approach. The spring
  // keeps its velocity when a nearby heading becomes the destination.
  function glide(now: number) {
    if (interrupted()) return cancel();
    if (now - time < 3) {
      raf = requestAnimationFrame(glide);
      return;
    }
    if (
      now >= landAt &&
      Math.abs(position - target) < 54 &&
      Math.abs(velocity) < 0.86
    ) {
      landAt = Infinity;
      anchor = nearby(target);
    }
    const dt = clamp(now - time, 2, 42);
    time = now;
    const to = anchor ?? target;
    // Critical damping for free scrolling, a few pixels of rebound for
    // headings. Integrate analytically so 60 and 120 Hz cover equal ground.
    const rate = anchor === undefined ? 0.023 : 0.0155;
    const frequency = anchor === undefined ? 0 : 0.0184;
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
  }
  function push(delta: number, now: number) {
    if (!raf || delta * ((anchor ?? target) - position) < 0 || interrupted())
      start(now);
    // Continue from the actual position when a new notch interrupts a
    // heading. Don't make up the old remaining distance a second time.
    if (anchor !== undefined) target = position;
    // During a run of notches, leave enough time for the next one before
    // aiming for a heading. A single notch can start settling sooner.
    landAt = now + (raf ? clamp(now - lastWheel + 38, 130, 170) : 104);
    lastWheel = now;
    anchor = undefined;
    const lag = Math.max(Math.abs(delta), innerHeight * 0.82);
    target = clamp(
      target + delta,
      Math.max(0, position - lag),
      Math.min(limit, position + lag),
    );
    velocity += delta * (raf ? 0.0025 : 0.0045);
    velocity =
      Math.sign(delta) *
      Math.min(Math.abs(velocity), Math.abs(target - position) * 0.023);
    if (!raf) glide(now);
  }
  function beginNative(kind: "pan" | "trackpad") {
    cancel();
    native = kind;
    previous = origin = scrollY;
    previousTime = performance.now();
    speed = 0;
  }
  function settle() {
    if (!native || touching) return;
    clearTimeout(timer);
    const y = scrollY,
      at = nearby(y, native === "pan");
    native = null;
    const now = frameTime();
    if (at !== undefined) {
      if (Math.abs(at - y) >= 1) {
        start(now);
        anchor = at;
        glide(now);
      }
    } else if (tail && y > 0 && y < maximum()) {
      // Only a short release without any native momentum gets this tail.
      push(tail, now);
    }
  }
  function afterNative() {
    clearTimeout(timer);
    timer = window.setTimeout(settle, native === "pan" ? 60 : 88);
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
    const now = frameTime(),
      mode = event.deltaMode,
      amount = Math.abs(event.deltaY);
    // Preserve native trackpad acceleration and momentum, including the
    // occasional large integral delta in a stream of small precise ones.
    const notch =
      mode !== 0 ||
      (!event.deltaX &&
        Number.isInteger(amount) &&
        amount >= 36 &&
        now - preciseAt > 180);
    if (!notch || !event.cancelable) {
      preciseAt = now;
      if (native !== "trackpad" || now - lastWheel > 170)
        beginNative("trackpad");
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
      if (!touching) {
        tail = 0;
        afterNative();
      }
    },
    { passive: true },
  );
  // scrollend follows the browser's momentum phase. The quiet timer also
  // covers engines which don't report this event for a finger swipe.
  window.addEventListener(
    "scrollend",
    () => {
      if (native === "pan" && !touching) settle();
    },
    { passive: true },
  );
  window.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length !== 1 || excluded(e.target)) return cancel();
      beginNative("pan");
      touching = true;
    },
    passive,
  );
  window.addEventListener(
    "touchend",
    () => {
      if (!touching) return;
      touching = false;
      const distance = scrollY - origin;
      if (
        Math.abs(distance) > 30 &&
        performance.now() - previousTime < 48 &&
        Math.abs(speed) > 0.17 &&
        speed * distance > 0
      ) {
        tail = clamp(speed * 51, -38, 38);
      }
      afterNative();
    },
    passive,
  );
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (e.pointerType !== "touch") cancel();
    },
    passive,
  );
  for (const name of [
    "touchcancel",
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

// During a slow first load WebKit can change the fragment but wait for
// images before scrolling. Keep the native URL, focus and history. Only
// help a same-page link if the viewport stayed put after activation.
function earlyLink(event: MouseEvent) {
  if (
    event.defaultPrevented ||
    event.button ||
    event.shiftKey ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    !(event.target instanceof Element)
  )
    return;
  const link = event.target.closest<HTMLAnchorElement>(
    'a[href^="#"]:not([target],[download])',
  );
  if (!link?.hash) return;
  const hash = link.hash,
    before = scrollY;
  requestAnimationFrame(() => {
    if (scrollY === before && location.hash === hash)
      document
        .getElementById(hash.slice(1))
        ?.scrollIntoView({ block: "start" });
  });
}

if (document.readyState !== "complete") {
  window.addEventListener("click", earlyLink, { passive: true });
  window.addEventListener(
    "load",
    () => window.removeEventListener("click", earlyLink),
    { once: true },
  );
}
scrolling();
feedback(reduce);
