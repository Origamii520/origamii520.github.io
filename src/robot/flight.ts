// The studio always reserves the original footprint. Only the button moves.
// The renderer, hit testing and IK all share this single screen-space camera.
export interface View {
  x: number;
  y: number;
  height: number;
  full: number;
  mini: number;
  lift: number;
  bank: number;
  docked: boolean;
}
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function flight(
  tap: HTMLButtonElement,
  paused: boolean,
  changed: (view: View) => void,
) {
  const studio = tap.parentElement!;
  const panel = tap.closest("figure")!.querySelector<HTMLElement>(".tricks")!;
  const floor = studio.querySelector<HTMLElement>(".floor")!;
  const hero = studio.closest<HTMLElement>("#home")!;
  const header = document.querySelector<HTMLElement>("header")!;
  const view: View = {
    x: 0,
    y: 0,
    height: 0,
    full: 0,
    mini: 0,
    lift: 0,
    bank: 0,
    docked: false,
  };
  let width = 0,
    height = 0,
    bar = 0,
    size = 0,
    inset = 0,
    edge = 0,
    gutter = 0,
    departureX = 0,
    departureY = 0,
    departureSize = 0;
  let homeX = 0,
    homeY = 0,
    start = 0,
    end = 0;
  let left = false,
    top = false,
    progress = 0,
    dragging = false;
  let targetX = 0,
    targetY = 0,
    cancel = 0,
    settle = 0;
  let dx = 0,
    dy = 0;

  function paint(x: number, y: number, bank: number) {
    view.x = x;
    view.y = y;
    view.bank = bank;
    if (!paused) {
      tap.style.transform = `translate3d(${x - homeX}px,${y - homeY}px,0) scale(${view.height / view.full})`;
    }
    changed(view);
  }

  function stop() {
    cancelAnimationFrame(cancel);
    clearTimeout(settle);
    cancel = 0;
  }

  // Maintain the chosen corner, including when the browser controls resize.
  function corner() {
    targetX = left ? edge : width - edge;
    targetY = top ? bar + inset : height - inset;
  }

  // Snapping is only for a released drag or avoiding controls. Scrolling
  // never waits on a transition, so reversing the wheel retraces the path.
  function snap(x: number, y: number, h: number) {
    const fromX = view.x,
      fromY = view.y,
      fromSize = view.height;
    const travel = Math.hypot(fromX - x, fromY - y, fromSize - h);
    if (travel < 1) {
      paint(x, y, 0);
      return;
    }
    const duration = Math.min(360, 175 + travel * 0.36);
    const startTime = performance.now();
    const lean = clamp((x - fromX) / size, -1, 1);
    const tick = (now: number) => {
      const t = clamp((now - startTime) / duration, 0, 1);
      const f = 1 - (1 - t) ** 3;
      view.height = mix(fromSize, h, f);
      paint(mix(fromX, x, f), mix(fromY, y, f), 4 * lean * f * (1 - f));
      cancel = t < 1 ? requestAnimationFrame(tick) : 0;
    };
    cancel = requestAnimationFrame(tick);
  }

  // Prefer a gap in the text near the chosen corner. Score only the narrow
  // strip that can intersect XQ and only after a scroll, never per frame.
  function safeCorner() {
    const half = size * 0.32;
    if (gutter >= edge + half) return { x: targetX, y: targetY, h: size };
    const radius = size * 0.42;
    const travel = Math.min(2 * size, height * 0.24);
    const lo = top ? targetY : targetY - travel;
    const hi = top ? targetY + travel : targetY;
    const blocks: { a: number; b: number; cost: number }[] = [];
    const near = (r: DOMRect) =>
      r.width &&
      r.height &&
      r.bottom > lo - radius &&
      r.top < hi + radius &&
      r.left < targetX + half &&
      r.right > targetX - half;
    const range = document.createRange();
    const controls =
      "a,button:not(.switch-machine),.machine-next,summary,video,[role=application],input,select,textarea";
    for (const el of document.querySelectorAll(
      "main :is(" + controls + ",p,li,h2,h3,h4,h5,.tools)",
    )) {
      const rect = el.getBoundingClientRect();
      if (!near(rect) || el.closest("#home")) continue;
      const interactive = el.matches(controls);
      if (!interactive) range.selectNodeContents(el);
      for (const r of interactive ? [rect] : range.getClientRects()) {
        if (near(r))
          blocks.push({
            a: r.top - 5,
            b: r.bottom + 5,
            cost: interactive ? 36 : 6,
          });
      }
    }
    let best = targetY,
      score = Infinity;
    for (let d = 0; d <= travel; d += 4) {
      const y = targetY + (top ? d : -d);
      let cost = d;
      for (const { a, b, cost: weight } of blocks) {
        cost +=
          weight *
          Math.max(0, Math.min(y + radius, b) - Math.max(y - radius, a));
      }
      if (cost < score) {
        score = cost;
        best = y;
      }
      if (cost === d) break;
    }
    // If there is no clear gap here, tuck closer to the edge instead of
    // leaping across the viewport. Keep a usable touch target on small phones.
    if (score > travel + 12) {
      const h = Math.max(62, size * 0.72);
      const margin = h * 0.3 + 1;
      return { x: left ? margin : width - margin, y: best, h };
    }
    return { x: targetX, y: best, h: size };
  }
  function clearControls() {
    if (!view.docked || dragging || document.hidden) return;
    const { x, y, h } = safeCorner();
    if (Math.hypot(x - view.x, y - view.y, h - view.height) > 1 || view.bank) {
      cancelAnimationFrame(cancel);
      snap(x, y, h);
    }
  }
  function check() {
    clearTimeout(settle);
    if (view.docked && !dragging) settle = window.setTimeout(clearControls, 95);
  }

  function place(force: boolean) {
    if (force) {
      tap.toggleAttribute("data-anchored", !paused);
      if (paused) tap.style.removeProperty("transform");
    }
    if (paused && !force) return;
    const scroll = window.scrollY;
    const t = paused ? 0 : clamp((scroll - start) / (end - start), 0, 1);
    if (t === 1 && view.docked && (!force || dragging)) {
      // Late fonts and pageshow can remeasure the studio mid-drag. Refresh
      // the transform against the new anchor without dropping the pointer.
      if (force) paint(view.x, view.y, view.bank);
      check();
      return;
    }
    stop();
    dragging = false;
    const wasAway = progress > 0;
    const direction = Math.sign(t - progress);
    if (view.docked && !force) {
      departureX = view.x;
      departureY = view.y;
      departureSize = view.height;
    } else if (!t || force) {
      departureX = targetX;
      departureY = targetY;
      departureSize = size;
    }
    progress = t;
    if (Boolean(t) !== wasAway) {
      tap.toggleAttribute("data-flying", t > 0);
      if (!t) {
        tap.style.removeProperty("--lift");
        floor.style.removeProperty("opacity");
        panel.style.removeProperty("opacity");
      }
    }
    const folded = t >= 0.23;
    if (panel.inert !== folded) panel.inert = folded;
    if (view.docked !== (t === 1)) {
      view.docked = t === 1;
      tap.toggleAttribute("data-docked", view.docked);
    }
    // Hermite interpolation starts at page velocity and ends at rest.
    // Travel sideways and fold the legs slightly before dropping to the edge.
    const f = ease(t),
      fold = ease(t * (2 - t));
    view.lift = fold;
    view.height = mix(view.full, departureSize, fold);
    if (t) {
      tap.style.setProperty("--lift", String(fold));
      floor.style.opacity = String(1 - ease(Math.min(t * 3.4, 1)));
      panel.style.opacity = String(1 - ease(clamp((t - 0.06) / 0.17, 0, 1)));
    }
    if (t === 1) {
      paint(departureX, departureY, 0);
      check();
    } else if (t) {
      const crossing = left && width > 720;
      const side = crossing
        ? ease(t * t * (2 - t))
        : width <= 720
          ? fold
          : ease(t * (1.65 - 0.65 * t));
      const x = mix(homeX, departureX, side);
      let y =
        mix(homeY - start, departureY, f) - (scroll - start) * (1 - t) ** 2;
      // A left-hand corner crosses the portrait column. Move underneath
      // the name and actions before traversing it, in either direction.
      if (crossing) {
        const pathMidpoint =
          (homeY - start + departureY) / 2 - (end - start) / 8;
        const below = Math.min(height * 0.74, homeY - start + view.full * 0.24);
        y += Math.sin(Math.PI * t) ** 2 * Math.max(0, below - pathMidpoint);
      }
      const clearance = Math.min(bar + 4, homeY - start - view.full * 0.42);
      paint(
        x,
        Math.max(y, clearance + view.height * 0.42),
        direction * Math.sign(departureX - homeX) * 4 * t * (1 - t),
      );
    } else paint(homeX, homeY - scroll, 0);
  }

  function measure() {
    const box = studio.getBoundingClientRect();
    if (!box.height) return;
    width = document.documentElement.clientWidth;
    height = window.innerHeight;
    bar = header.getBoundingClientRect().height;
    const compact = width <= 720 || height < 540;
    size = compact
      ? clamp(width * 0.21, 79, 94)
      : clamp(width * 0.085, 96, 132);
    view.mini = size;
    edge = size * 0.35 + (compact ? 2 : 5);
    gutter = hero.querySelector(".opening")!.getBoundingClientRect().left;
    inset = size * 0.5 + (compact ? 8 : 11);
    homeX = box.left + box.width / 2;
    homeY = box.top + scrollY + box.height / 2;
    view.full = box.height;
    start = Math.max(0, homeY - box.height * 0.405 - bar - 20);
    end = Math.max(
      start + 180,
      hero.getBoundingClientRect().bottom + scrollY - bar - box.height * 0.24,
    );
    tap.style.setProperty("--anchor-x", homeX - box.width * 0.23 + "px");
    tap.style.setProperty("--anchor-y", homeY - box.height * 0.42 + "px");
    tap.style.setProperty("--studio-width", box.width + "px");
    tap.style.setProperty("--studio-height", box.height + "px");
    corner();
    place(true);
  }

  const resize = new ResizeObserver(measure);
  for (const el of [studio, hero, header]) resize.observe(el);
  window.addEventListener("resize", measure);
  window.addEventListener("pageshow", measure);
  window.addEventListener("scroll", () => place(false), { passive: true });
  document.addEventListener("focusin", check);
  document.addEventListener("click", check, { passive: true });
  measure();
  return {
    view,
    pause(value: boolean) {
      paused = value;
      place(true);
    },
    pick(x: number, y: number) {
      if (!view.docked) return;
      stop();
      dragging = true;
      dx = view.x - x;
      dy = view.y - y;
    },
    move(x: number, y: number) {
      if (!dragging) return;
      const margin = Math.min(edge, view.height * 0.33);
      const next = clamp(x + dx, margin, width - margin);
      paint(
        next,
        clamp(y + dy, bar + inset, height - inset),
        clamp((next - view.x) / 22, -1, 1),
      );
    },
    drop(moved: boolean) {
      if (!dragging) return;
      dragging = false;
      if (moved) {
        left = view.x < width / 2;
        top = view.y < (height + bar) / 2;
        corner();
      }
      clearControls();
    },
    key(key: string) {
      if (!view.docked || dragging) return false;
      if (key === "ArrowLeft") left = true;
      else if (key === "ArrowRight") left = false;
      else if (key === "ArrowUp") top = true;
      else if (key === "ArrowDown") top = false;
      else if (key === "Home") top = left = false;
      else return false;
      stop();
      corner();
      clearControls();
      return true;
    },
  };
}
