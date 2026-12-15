import { useEffect, useRef, useState } from "react";
import {
  Hand,
  MoveHorizontal,
  Pause,
  Play,
  RotateCcw,
  Heart,
  PersonStanding,
} from "lucide-react";
import type { Lang } from "../data/projects";
import type { Trick } from "../robot/frame";
import { animate } from "../robot/motion";

const tricks = [
  { id: "wave", icon: Hand, zh: "挥手", en: "Wave" },
  { id: "heart", icon: Heart, zh: "比心", en: "Heart" },
  { id: "bow", icon: PersonStanding, zh: "鞠躬", en: "Bow" },
] as const;

const media = matchMedia("(prefers-reduced-motion: reduce)");

export function Companion({
  lang,
  dark,
  greeting,
}: {
  lang: Lang;
  dark: boolean;
  greeting: number;
}) {
  const z = lang === "zh";
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof animate> | undefined>(undefined);
  const drag = useRef({ id: -1, start: 0, angle: 0, moved: false });
  const angle = useRef(0);
  const hit = useRef(true);
  const [rotated, setRotated] = useState(false);
  const [action, setAction] = useState<Trick | null>(null);
  const [paused, setPaused] = useState(() => media.matches);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [mainThread, setMainThread] = useState(false);
  const theme = useRef(dark);
  const live = ready && !paused && !failed;
  const [dragging, setDragging] = useState(false);
  const turn = (value: number) => {
    angle.current = value;
    engine.current?.turn(value);
    setRotated(Math.abs(value) > 0.01);
  };
  useEffect(() => {
    const update = () => setPaused(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    theme.current = dark;
    engine.current?.theme(dark);
  }, [dark]);
  useEffect(() => {
    const element = canvas.current;
    if (paused || failed || !element) return;
    let active = true;
    const fallback = () => {
      if (!active) return;
      if (
        !mainThread &&
        typeof element.transferControlToOffscreen === "function"
      )
        setMainThread(true);
      else setFailed(true);
    };
    element.addEventListener("webglcontextlost", fallback);
    // Only fetch the renderer when XQ is in view. A visitor
    // opening a project link can play the demo without loading Three.js.
    const start = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || !active || engine.current) return;
      start.disconnect();
      try {
        engine.current = animate(
          element,
          theme.current,
          mainThread,
          () => {
            if (active) setReady(true);
          },
          fallback,
          () => setAction(null),
        );
      } catch {
        fallback();
      }
    });
    start.observe(element);
    return () => {
      active = false;
      start.disconnect();
      element.removeEventListener("webglcontextlost", fallback);
      engine.current?.dispose();
      engine.current = undefined;
      setReady(false);
      angle.current = 0;
      setRotated(false);
    };
  }, [paused, failed, mainThread]);
  useEffect(() => {
    if (greeting > 0) setAction("wave");
  }, [greeting]);
  useEffect(() => {
    if (live) engine.current?.play(action);
  }, [live, action]);
  const say = (id: Trick) =>
    setAction((current) => (current === id ? null : id));
  const pose = live ? null : action;
  const image = pose ? (dark ? "dark-" : "") + pose : dark ? "dark" : "still";
  return (
    <figure
      className="companion"
      aria-label={z ? "人形机器人 XQ" : "XQ, an interactive humanoid robot"}
    >
      <div className="studio">
        <div aria-hidden="true" className="floor">
          <i />
          <i />
          <i />
        </div>
        <button
          className={"robot-tap" + (dragging ? " dragging" : "")}
          type="button"
          aria-label={z ? "和 XQ 打招呼" : "Say hello to XQ"}
          aria-describedby="xq-hint"
          onPointerDown={(e) => {
            if (!live || !e.isPrimary || e.button !== 0) return;
            const bounds = e.currentTarget.getBoundingClientRect();
            const x = Math.abs((e.clientX - bounds.left) / bounds.width - 0.5);
            hit.current = x < 0.24 || Math.abs(angle.current) > 0.01;
            drag.current = {
              id: e.pointerId,
              start: e.clientX,
              angle: angle.current,
              moved: false,
            };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!live || e.pointerId !== d.id) return;
            const dx = e.clientX - d.start;
            if (!d.moved && Math.abs(dx) < 5) return;
            d.moved = true;
            setDragging(true);
            turn(d.angle + (dx * 7) / e.currentTarget.offsetWidth);
          }}
          onLostPointerCapture={() => {
            drag.current.id = -1;
            setDragging(false);
          }}
          onKeyDown={(e) => {
            if (!live || !["ArrowRight", "ArrowLeft", "Home"].includes(e.key))
              return;
            e.preventDefault();
            turn(
              e.key === "Home"
                ? 0
                : angle.current + (e.key === "ArrowRight" ? 0.4 : -0.4),
            );
          }}
          onClick={(e) => {
            if (e.detail === 0 || !live || (!drag.current.moved && hit.current))
              say("wave");
            drag.current.moved = false;
          }}
        >
          <img
            width="1160"
            height="846"
            src={"/images/xq/" + image + ".webp"}
            srcSet={
              pose
                ? undefined
                : "/images/compact/" +
                  image +
                  ".webp 768w, /images/xq/" +
                  image +
                  ".webp 1160w"
            }
            sizes={
              pose
                ? undefined
                : "(max-width: 720px) 104vw, (max-width: 1280px) 63vw, 820px"
            }
            alt=""
            draggable={false}
            fetchPriority="high"
            hidden={live}
          />
          <canvas
            key={paused ? "paused" : mainThread ? "local" : "worker"}
            ref={canvas}
            aria-hidden="true"
            className={live ? "ready" : ""}
          />
        </button>
        <span id="xq-hint" className="xq-hint">
          {live ? (
            <>
              <MoveHorizontal size={15} />
              {z
                ? "移动指针互动 · 拖动旋转"
                : "Move to interact · Drag to rotate"}
            </>
          ) : z ? (
            "点击切换姿势"
          ) : (
            "Tap to change pose"
          )}
        </span>
      </div>
      <figcaption className="tricks">
        <span className="xq-name">XQ</span>
        <span className="divider" />
        {tricks.map(({ id, icon: Glyph, ...label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === action}
            onClick={() => say(id)}
          >
            <Glyph size={16} /> {label[lang]}
          </button>
        ))}
        {(rotated || !failed) && <span className="divider" />}
        {rotated && (
          <button
            className="icon-button"
            type="button"
            title={z ? "恢复正面" : "Reset view"}
            aria-label={z ? "恢复正面" : "Reset view"}
            onClick={() => turn(0)}
          >
            <RotateCcw size={16} />
          </button>
        )}
        {!failed && (
          <button
            className="icon-button"
            type="button"
            onClick={() => {
              setPaused(!paused);
              setAction(null);
            }}
            title={
              paused
                ? z
                  ? "开启动画"
                  : "Enable animation"
                : z
                  ? "暂停动画"
                  : "Pause animation"
            }
            aria-label={
              paused
                ? z
                  ? "开启动画"
                  : "Enable animation"
                : z
                  ? "暂停动画"
                  : "Pause animation"
            }
          >
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
        )}
      </figcaption>
    </figure>
  );
}
