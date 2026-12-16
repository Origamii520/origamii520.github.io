import { flight } from "./flight";
import { animate } from "./motion";
import type { Trick } from "./frame";

// This controller can run before React or any external script has arrived.
export function startCharacter() {
  const host = document.querySelector<HTMLElement>(".companion");
  if (!host || host.dataset.bound) return;
  host.dataset.bound = "true";
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  const tap = host.querySelector<HTMLButtonElement>(".robot-tap")!;
  const panel = host.querySelector<HTMLElement>(".tricks")!;
  const hint = host.querySelector<HTMLElement>("#xq-hint")!;
  const actions = [
    ...panel.querySelectorAll<HTMLButtonElement>("[data-trick]"),
  ];
  const pause = panel.querySelector<HTMLButtonElement>("[data-motion]")!;
  const reset = document.createElement("button");
  reset.type = "button";
  reset.className = "icon-button xq-reset";
  reset.innerHTML =
    '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4v6h6M3 10a9 9 0 1 1 1 7"/></svg>';
  const still = tap.querySelector("img")!;
  let canvas = tap.querySelector("canvas")!;
  let action: Trick | null = null,
    engine: ReturnType<typeof animate> | undefined;
  let angle = 0,
    paused = media.matches,
    ready = false,
    broken = false,
    local = false;
  let pointer = -1,
    moved = false,
    hit = true,
    carrying = false,
    docked = false;
  let startX = 0,
    startY = 0,
    previous = 0,
    dragWidth = 1;
  let releaseX = 0,
    releaseY = 0,
    ignoreJitter = false;
  let generation = 0,
    autoTurn = 0,
    autoPose = 0;
  const html = document.documentElement;
  let dark = html.dataset.theme === "dark";
  function update() {
    const z = html.lang !== "en";
    const live = ready && !paused && !broken;
    host!.setAttribute(
      "aria-label",
      z ? "人形机器人 XQ" : "XQ, an interactive humanoid robot",
    );
    tap.setAttribute(
      "aria-label",
      docked
        ? z
          ? "XQ · 点按挥手，拖动或用方向键换角"
          : "XQ · Tap to wave, drag or use arrow keys to move"
        : z
          ? "和 XQ 打招呼"
          : "Say hello to XQ",
    );
    if (docked)
      tap.title = z ? "拖动换角 · 点按挥手" : "Drag to a corner · Tap to wave";
    else tap.removeAttribute("title");
    const pauseText = paused
      ? z
        ? "开启动画"
        : "Enable animation"
      : z
        ? "暂停动画"
        : "Pause animation";
    pause.title = pauseText;
    pause.setAttribute("aria-label", pauseText);
    pause
      .querySelector("path")!
      .setAttribute("d", paused ? "M6 4l13 8-13 8Z" : "M7 5v14M17 5v14");
    reset.title = z ? "恢复正面" : "Reset view";
    reset.setAttribute("aria-label", reset.title);
    if (broken && pause.isConnected) {
      pause.previousElementSibling?.remove();
      pause.remove();
    }
    const words = z ? ["挥手", "比心", "鞠躬"] : ["Wave", "Heart", "Bow"];
    actions.forEach((button, i) => {
      button.querySelector("span")!.textContent = words[i];
      button.setAttribute(
        "aria-pressed",
        String(action === button.dataset.trick),
      );
    });
    hint.textContent = docked
      ? tap.title
      : live
        ? z
          ? "移动指向 · 拖动旋转 · 松手自动回正"
          : "Move to point · Drag to turn · Auto-return"
        : paused || broken
          ? z
            ? "点击切换姿势"
            : "Tap to change pose"
          : "";
    if (paused || broken || (!ready && action)) {
      const pose = action
        ? (dark ? "dark-" : "") + action
        : dark
          ? "dark"
          : "still";
      const src = "/images/xq/" + pose + ".webp";
      if (still.getAttribute("src") !== src) {
        clearTimeout(autoPose);
        if (!still.naturalWidth) tap.classList.remove("has-pose");
        still.src = src;
      }
      if (still.complete && still.naturalWidth) tap.classList.add("has-pose");
      still.hidden = false;
    } else {
      still.hidden = true;
      tap.classList.remove("has-pose");
    }
    canvas.classList.toggle("ready", live);
    tap.classList.toggle("live", live);
  }

  const travel = flight(tap, paused, (view) => {
    if (view.lift && angle && pointer === -1) turn(0);
    if (view.docked !== docked) {
      docked = view.docked;
      if (pointer !== -1) finishDrag(true);
      update();
    }
    engine?.layout();
  });

  function dispose() {
    generation++;
    clearTimeout(autoTurn);
    finishDrag(true);
    engine?.dispose();
    engine = undefined;
    canvas.replaceWith((canvas = canvas.cloneNode(false) as HTMLCanvasElement));
    ready = false;
    reset.remove();
    angle = 0;
    tap.classList.remove("live", "dragging");
    pointer = -1;
  }
  function init() {
    if (paused || broken || engine) return;
    const token = ++generation;
    function fail() {
      if (token !== generation) return;
      dispose();
      if (!local) {
        local = true;
        init();
      } else {
        broken = true;
        update();
        resetPoseLater();
      }
    }
    canvas.addEventListener("webglcontextlost", fail, { once: true });
    try {
      engine = animate(
        canvas,
        travel.view,
        dark,
        local,
        () => {
          if (token !== generation) return;
          clearTimeout(autoPose);
          ready = true;
          update();
        },
        () => queueMicrotask(fail),
        () => {
          if (token === generation) {
            action = null;
            update();
          }
        },
      );
      if (action) engine.play(action);
    } catch {
      queueMicrotask(fail);
    }
  }
  function motion(next: boolean) {
    if (next === paused) return;
    paused = next;
    clearTimeout(autoPose);
    action = null;
    if (paused) dispose();
    travel.pause(paused);
    if (!paused) init();
    update();
  }

  // A manual view is temporary. The first fresh pointer target can reclaim
  // attention immediately, even while XQ is easing back to the front.
  function turn(next: number) {
    clearTimeout(autoTurn);
    angle = next;
    engine?.turn(next);
    if (Math.abs(next) > 0.01) {
      if (!reset.isConnected) panel.prepend(reset);
    } else reset.remove();
  }
  function releaseTurn() {
    clearTimeout(autoTurn);
    if (angle) autoTurn = window.setTimeout(() => turn(0), 1700);
  }
  // On slow connections a still can take longer to arrive than its entire
  // display interval. Count from the loaded pose, including cached images.
  still.onload = () => {
    if (still.hidden || !still.complete) return;
    tap.classList.add("has-pose");
    resetPoseLater();
  };
  still.onerror = () => {
    if (still.hidden || !still.complete || still.naturalWidth) return;
    tap.classList.remove("has-pose");
    still.hidden = true;
    if (action && !engine) {
      action = null;
      update();
    }
  };
  function resetPoseLater() {
    clearTimeout(autoPose);
    if (action && !engine && still.complete && still.naturalWidth)
      autoPose = window.setTimeout(() => {
        action = null;
        update();
      }, 2300);
  }
  function gesture(key: Trick, force = false) {
    if (angle) turn(0);
    action = !force && action === key ? null : key;
    engine?.play(action);
    update();
    resetPoseLater();
  }

  actions.forEach((b) =>
    b.addEventListener("click", () => gesture(b.dataset.trick as Trick)),
  );
  reset.addEventListener("click", () => {
    turn(0);
    tap.focus({ preventScroll: true });
  });
  pause.addEventListener("click", () => motion(!paused));
  media.addEventListener("change", () => motion(media.matches));
  document
    .querySelector(".brand")
    ?.addEventListener("click", () => gesture("wave", true));

  tap.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    hit = true;
    moved = false;
    if (!engine && !docked) return;
    clearTimeout(autoTurn);
    carrying = docked;
    startX = e.clientX;
    startY = e.clientY;
    previous = angle;
    if (carrying) travel.pick(startX, startY);
    dragWidth = travel.view.height * (740 / 540) * 0.68;
    hit =
      carrying ||
      Math.abs(startX - travel.view.x) < 0.26 * travel.view.height ||
      Math.abs(angle) > 0.01;
    if (!hit) {
      engine?.point(e.clientX, e.clientY, e.pointerType === "touch", true);
      releaseTurn();
      return;
    }
    pointer = e.pointerId;
    tap.setPointerCapture(pointer);
  });
  tap.addEventListener("pointermove", (e) => {
    if (pointer !== e.pointerId) return;
    const dx = e.clientX - startX;
    if (!moved) {
      const slop = e.pointerType === "touch" ? 9 : 6;
      if (Math.hypot(dx, carrying ? e.clientY - startY : 0) < slop) return;
      moved = true;
      tap.classList.add("dragging");
      engine?.play(null);
      engine?.rest();
    }
    if (carrying) travel.move(e.clientX, e.clientY);
    else turn(previous + (dx * 7) / dragWidth);
  });
  function finishDrag(cancelled: boolean) {
    if (pointer === -1) return;
    const id = pointer;
    pointer = -1;
    if (tap.hasPointerCapture(id)) tap.releasePointerCapture(id);
    tap.classList.remove("dragging");
    if (carrying) travel.drop(moved && !cancelled);
    else releaseTurn();
    carrying = false;
  }
  const finish = (e: PointerEvent) => {
    if (e.pointerId !== pointer) return;
    releaseX = e.clientX;
    releaseY = e.clientY;
    ignoreJitter = e.type === "pointerup";
    finishDrag(!ignoreJitter);
  };
  tap.addEventListener("pointerup", finish);
  tap.addEventListener("pointercancel", finish);
  tap.addEventListener("lostpointercapture", finish);
  tap.addEventListener("keydown", (e) => {
    if (travel.key(e.key)) {
      e.preventDefault();
      return;
    }
    if (
      !engine ||
      docked ||
      !["ArrowRight", "ArrowLeft", "Home"].includes(e.key)
    )
      return;
    e.preventDefault();
    engine.play(null);
    turn(e.key === "Home" ? 0 : angle + (e.key === "ArrowRight" ? 0.4 : -0.4));
    releaseTurn();
  });
  tap.addEventListener("click", (e) => {
    if (!e.detail || (!moved && (hit || !engine))) gesture("wave", true);
    moved = false;
  });

  function point(
    x: number,
    y: number,
    touch: boolean,
    down: boolean,
    target: EventTarget | null,
  ) {
    if (!engine || pointer !== -1 || document.fullscreenElement) return;
    if (target instanceof Element && target.closest(".tricks,dialog")) return;
    // Do not turn a press on the model into a point before drag detection.
    if (down && target instanceof Node && tap.contains(target)) return;
    if (ignoreJitter && !down && Math.hypot(x - releaseX, y - releaseY) < 14)
      return;
    ignoreJitter = false;
    if (angle) turn(0);
    engine.point(x, y, touch, down);
  }
  // Let the browser distinguish the start of a swipe from a tap. Quick
  // taps point on release, a held finger tracks after a short grace period.
  let touchTimer = 0;
  function clearTouch() {
    clearTimeout(touchTimer);
    touchTimer = 0;
  }
  const follow = (e: PointerEvent) => {
    if (!e.isPrimary || e.buttons > 1) return;
    const touch = e.pointerType === "touch",
      down = e.type === "pointerdown";
    if (touch && down) {
      clearTouch();
      if (e.target instanceof Node && tap.contains(e.target)) return;
      touchTimer = window.setTimeout(() => {
        touchTimer = 0;
        point(e.clientX, e.clientY, true, true, e.target);
      }, 68);
    } else if (!touch || !touchTimer)
      point(e.clientX, e.clientY, touch, down, e.target);
  };
  const passive = { passive: true, capture: true };
  window.addEventListener("pointermove", follow, passive);
  window.addEventListener("pointerdown", follow, passive);
  window.addEventListener(
    "pointerup",
    (e) => {
      if (touchTimer && e.isPrimary && e.pointerType === "touch") {
        clearTouch();
        point(e.clientX, e.clientY, true, true, e.target);
      }
    },
    passive,
  );
  window.addEventListener(
    "pointercancel",
    (e) => {
      if (e.isPrimary && e.pointerType === "touch") {
        clearTouch();
        engine?.rest();
      }
    },
    passive,
  );
  function relax() {
    clearTouch();
    finishDrag(true);
    if (angle) turn(0);
    engine?.rest();
  }
  window.addEventListener("blur", relax);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) relax();
  });
  document.documentElement.addEventListener("pointerleave", (e) => {
    if (pointer === -1 && e.pointerType !== "touch") engine?.rest();
  });
  const appearance = new MutationObserver(() => {
    const next = html.dataset.theme === "dark";
    if (next !== dark) {
      dark = next;
      engine?.theme(dark);
    }
    update();
  });
  appearance.observe(html, {
    attributes: true,
    attributeFilter: ["lang", "data-theme"],
  });
  update();
  // Direct links also have a visible XQ. The same canvas remains alive as
  // anchor navigation and the page module move it between the two views.
  init();
}
