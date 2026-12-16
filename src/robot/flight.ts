// The studio reserves the original footprint. A single fixed surface outside
// the clipped hero stays composited even when Safari culls the entire section.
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
    size = 0;
  let minX = 0,
    minY = 0,
    maxX = 0,
    maxY = 0;
  let homeX = 0,
    homeY = 0,
    start = 0,
    end = 0;
  let left = false,
    top = false,
    dragging = false;
  let dx = 0,
    dy = 0,
    animation = 0,
    checkTimer = 0,
    offset = 0,
    lastScroll = -1;

  function paint(x: number, y: number, h: number, bank: number) {
    view.x = x;
    view.y = y;
    view.height = h;
    view.bank = bank;
    if (!paused || view.docked)
      tap.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%) scale(${h / view.full})`;
    changed(view);
  }

  function stop() {
    cancelAnimationFrame(animation);
    animation = 0;
  }

  const cornerX = () => (left ? minX + offset : maxX - offset);

  // Fixed height, size and side. If the resting model covers the centre
  // of a small control, leave just enough horizontal room to press it.
  // Hit-test only the corner after scrolling, never scan text or the page.
  function clearance() {
    const x = left ? minX : maxX,
      y = top ? minY : maxY;
    if (width > 1400) return 0;
    const dir = left ? 1 : -1;
    function overlap(cx: number) {
      let shift = 0;
      for (const dx of [0, 0.22])
        for (const dy of [0, -0.27, 0.27]) {
          for (const el of document.elementsFromPoint(
            cx + dir * dx * size,
            y + dy * size,
          )) {
            if (el === tap || !el.matches("button:enabled,a[href],summary"))
              continue;
            const r = el.getBoundingClientRect();
            if (
              r.width > 1.4 * size ||
              r.height > size ||
              Math.abs((r.left + r.right) * 0.5 - cx) > size * 0.32 ||
              Math.abs((r.top + r.bottom) * 0.5 - y) > size * 0.42
            )
              continue;
            shift = Math.max(
              shift,
              dir * ((left ? r.right : r.left) - cx) + 0.32 * size + 4,
            );
          }
        }
      return shift;
    }
    const shift = Math.min(overlap(x), size * 0.72);
    return shift && !overlap(x + dir * shift) ? shift : 0;
  }
  function checkCorner() {
    if (!view.docked || dragging || document.hidden) return;
    if (animation) {
      checkTimer = window.setTimeout(checkCorner, 100);
      return;
    }
    const shift = clearance();
    if (Math.abs(shift - offset) > 1) snap(shift);
  }

  function snap(shift = clearance()) {
    stop();
    clearTimeout(checkTimer);
    offset = shift;
    tap.toggleAttribute("data-upper", top);
    const x = cornerX(),
      y = top ? minY : maxY;
    const fromX = view.x,
      fromY = view.y;
    const travel = Math.hypot(x - fromX, y - fromY);
    if (paused || travel < 1) {
      paint(x, y, size, 0);
      return;
    }
    const duration = Math.min(365, 172 + travel * 0.43);
    const startTime = performance.now();
    const lean = travel < size ? 0 : clamp((x - fromX) / size, -1, 1);
    const tick = (now: number) => {
      const t = clamp((now - startTime) / duration, 0, 1);
      const f = 1 - (1 - t) ** 3;
      paint(mix(fromX, x, f), mix(fromY, y, f), size, 3 * lean * f * (1 - f));
      animation = t < 1 ? requestAnimationFrame(tick) : 0;
    };
    animation = requestAnimationFrame(tick);
  }

  function place(force = false) {
    const scroll = Math.max(0, window.scrollY);
    if (scroll === lastScroll && !force) return;
    lastScroll = scroll;
    // Reduced motion keeps a stationary companion. Switch only once the
    // original model has left the viewport, without an animated traversal.
    const t = paused
      ? Number(scroll >= homeY + view.full * 0.42 - bar)
      : clamp((scroll - start) / (end - start), 0, 1);
    const docked = t === 1;
    // When motion is disabled the home image belongs to the grid. Keep
    // its native position even between a viewport resize and the next frame.
    if (paused && !docked) {
      if (tap.parentElement !== studio) studio.prepend(tap);
      tap.removeAttribute("data-anchored");
      tap.style.removeProperty("transform");
      if (!force && !view.docked) return;
    } else if (tap.parentElement !== document.body) {
      tap.setAttribute("data-anchored", "");
      document.body.append(tap);
    }
    clearTimeout(checkTimer);
    if (docked && !dragging && width <= 1400)
      checkTimer = window.setTimeout(checkCorner, 155);
    if (docked && view.docked && !force) return;
    if (view.docked && !docked) {
      offset = clamp(left ? view.x - minX : maxX - view.x, 0, size * 0.72);
    }
    if (docked && dragging) {
      paint(
        clamp(view.x, minX, maxX),
        clamp(view.y, minY, maxY),
        size,
        view.bank,
      );
      return;
    }
    if (animation) stop();
    dragging = false;
    if (force || !!t !== !!view.lift) {
      tap.toggleAttribute("data-flying", !!t && !paused);
      studio.toggleAttribute("data-away", !!t);
    }
    if (view.docked !== docked) {
      view.docked = docked;
      tap.toggleAttribute("data-docked", docked);
    }
    const folded = t >= 0.17;
    if (panel.inert !== folded) panel.inert = folded;
    if (!t) {
      if (view.lift || force) {
        tap.style.removeProperty("--lift");
        floor.style.removeProperty("opacity");
        panel.style.removeProperty("opacity");
        panel.style.removeProperty("transform");
      }
      view.lift = offset = 0;
      paint(homeX, homeY - scroll, view.full, 0);
      return;
    }
    const fold = ease(t * (1.45 - 0.45 * t));
    view.lift = fold;
    tap.style.setProperty("--lift", String(fold));
    // Let the controls leave below the feet, without passing through them.
    const follow = start ? (scroll - start) * (1 - t) ** 3 : 0;
    floor.style.opacity = String(1 - ease(Math.min(t * 5, 1)));
    panel.style.opacity = String(1 - ease(Math.min(t / 0.17, 1)));
    panel.style.transform = folded
      ? ""
      : `translateY(${(scroll - start - follow) * 0.88}px)`;
    const cornerY = top ? minY : maxY;
    if (docked) {
      paint(cornerX(), cornerY, size, 0);
      return;
    }

    // Horizontal travel starts early unless crossing the name column. The
    // tangent matches native page motion on phones; desktop starts at rest.
    const cross = left && width > 720;
    const side = cross ? ease(t * t * (1.2 - 0.2 * t)) : fold;
    const arc = 4 * t * (1 - t);
    const rise = cross && top ? t * t * t : t;
    const y = mix(homeY - start, cornerY, ease(rise)) - follow;
    const bank = clamp((cornerX() - homeX) / 200, -1, 1) * arc * 0.65;
    paint(mix(homeX, cornerX(), side), y, mix(view.full, size, fold), bank);
  }

  function measure() {
    const box = studio.getBoundingClientRect();
    if (!box.height) return;
    const vp = window.visualViewport;
    // At normal zoom browser chrome and the on-screen keyboard can change
    // the usable height without changing the document's layout viewport.
    width = document.documentElement.clientWidth;
    height =
      vp && vp.scale === 1 ? Math.min(innerHeight, vp.height) : innerHeight;
    bar = header.getBoundingClientRect().height;
    const compact = width <= 720 || height < 540;
    view.mini = size = compact
      ? clamp(width * 0.24, 88, 103)
      : clamp(width * 0.093, 111, 158);
    const safe = getComputedStyle(floor);
    const edge = size * 0.37 + 6;
    minX = edge + (parseFloat(safe.getPropertyValue("--safe-left")) || 0);
    maxX =
      width - edge - (parseFloat(safe.getPropertyValue("--safe-right")) || 0);
    minY = bar + size * 0.5 + 6;
    maxY = Math.max(
      minY,
      height -
        size * 0.5 -
        (compact ? 10 : 15) -
        (parseFloat(safe.getPropertyValue("--safe-bottom")) || 0),
    );
    homeX = box.left + box.width / 2;
    homeY = box.top + scrollY + box.height / 2;
    view.full = box.height;
    start =
      width <= 720 ? Math.max(0, homeY - box.height * 0.75 - bar - 60) : 0;
    end = Math.max(
      start + 200,
      hero.getBoundingClientRect().bottom +
        scrollY -
        bar -
        Math.min(96, box.height * 0.2),
    );
    tap.style.setProperty("--studio-height", box.height + "px");
    place(true);
  }

  // Move before the first WebGL paint. Only paused still images can
  // change parents, so a live canvas keeps its context throughout.
  const resize = new ResizeObserver(measure);
  for (const el of [studio, hero, header]) resize.observe(el);
  window.addEventListener("resize", measure);
  window.visualViewport?.addEventListener("resize", measure);
  window.addEventListener("pageshow", measure);
  window.addEventListener("scroll", () => place(), { passive: true });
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
      const next = clamp(x + dx, minX, maxX);
      paint(
        next,
        clamp(y + dy, minY, maxY),
        size,
        paused ? 0 : clamp((next - view.x) / 32, -0.75, 0.75),
      );
    },
    drop(moved: boolean) {
      if (!dragging) return;
      dragging = false;
      if (moved) {
        left = view.x < width / 2;
        top = view.y < (height + bar) / 2;
      }
      snap();
    },
    key(key: string) {
      if (!view.docked || dragging) return false;
      if (key === "ArrowLeft") left = true;
      else if (key === "ArrowRight") left = false;
      else if (key === "ArrowUp") top = true;
      else if (key === "ArrowDown") top = false;
      else if (key === "Home") top = left = false;
      else return false;
      snap();
      return true;
    },
  };
}
