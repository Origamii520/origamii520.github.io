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
  reset.className = "icon-button";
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
    local = false,
    visible = false;
  let dragWidth = 1;
  let pointer = -1,
    start = 0,
    previous = 0,
    moved = false,
    hit = true;
  let generation = 0;
  const html = document.documentElement;
  let dark = html.dataset.theme === "dark";
  function update() {
    const z = html.lang !== "en";
    const live = ready && !paused && !broken;
    host!.setAttribute(
      "aria-label",
      z ? "人形机器人 XQ" : "XQ, an interactive humanoid robot",
    );
    tap.setAttribute("aria-label", z ? "和 XQ 打招呼" : "Say hello to XQ");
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
    hint.textContent = live
      ? z
        ? "↔ 移动指针互动 · 拖动旋转"
        : "↔ Move to interact · Drag to rotate"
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
        if (!still.naturalWidth) tap.classList.remove("has-pose");
        still.onload = () => tap.classList.add("has-pose");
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
  function dispose() {
    generation++;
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
    if (paused || broken || engine || !visible) return;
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
      }
    }
    canvas.addEventListener("webglcontextlost", fail, { once: true });
    try {
      engine = animate(
        canvas,
        dark,
        local,
        () => {
          if (token !== generation) return;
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
    action = null;
    if (paused) dispose();
    else init();
    update();
  }
  function gesture(key: Trick) {
    action = action === key ? null : key;
    engine?.play(action);
    update();
  }
  function turn(next: number) {
    angle = next;
    engine?.turn(angle);
    if (Math.abs(angle) > 0.01) {
      if (!reset.isConnected) panel.insertBefore(reset, pause);
    } else reset.remove();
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
  document.querySelector(".brand")?.addEventListener("click", () => {
    action = "wave";
    engine?.play(action);
    update();
  });
  tap.addEventListener("pointerdown", (e) => {
    if (!engine || !e.isPrimary || e.button !== 0) return;
    const rect = tap.getBoundingClientRect();
    dragWidth = rect.width;
    hit =
      Math.abs((e.clientX - rect.left) / rect.width - 0.5) < 0.24 ||
      Math.abs(angle) > 0.01;
    start = e.clientX;
    previous = angle;
    moved = false;
    pointer = e.pointerId;
    tap.setPointerCapture(pointer);
  });
  tap.addEventListener("pointermove", (e) => {
    if (pointer !== e.pointerId || !engine) return;
    const dx = e.clientX - start;
    if (!moved && Math.abs(dx) < 5) return;
    if (!moved) tap.classList.add("dragging");
    moved = true;
    turn(previous + (dx * 7) / dragWidth);
  });
  tap.addEventListener("lostpointercapture", () => {
    pointer = -1;
    tap.classList.remove("dragging");
  });
  tap.addEventListener("keydown", (e) => {
    if (!engine || !["ArrowRight", "ArrowLeft", "Home"].includes(e.key)) return;
    e.preventDefault();
    turn(e.key === "Home" ? 0 : angle + (e.key === "ArrowRight" ? 0.4 : -0.4));
  });
  tap.addEventListener("click", (e) => {
    if (!e.detail || !engine || (!moved && hit)) gesture("wave");
    moved = false;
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
  const observe = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) {
      init();
      if (engine || broken) observe.disconnect();
    }
  });
  // Home is the only entry that needs a GPU context before the first layout.
  // Direct project links are scrolled into place by the page before observing.
  if (!location.hash || location.hash === "#home") {
    visible = true;
    init();
  } else {
    const watch = () => requestAnimationFrame(() => observe.observe(tap));
    if (document.querySelector("#root[data-mounted]")) watch();
    else document.addEventListener("portfolio:mounted", watch, { once: true });
  }
}
