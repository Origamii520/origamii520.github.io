import {
  useLayoutEffect,
  useEffect,
  useMemo,
  useState,
  useRef,
  useCallback,
} from "react";
import {
  ArrowRight,
  Check,
  RotateCcw,
  Play,
  Pause,
  Maximize2,
  Minimize2,
  Undo2,
  Redo2,
  MapPin,
  PenLine,
  Eraser,
  Scan,
  CornerDownRight,
  Layers2,
  ExternalLink,
  Info,
  ChevronRight,
} from "lucide-react";
import { c, type Copy, type Lang } from "../data/projects";
import { External } from "../components/Identity";
import { lessons, model, type Mission } from "./lessons";
import { Plan } from "./Plan";
import { timing } from "./chapters";
import * as g from "./grid";
import type { Edits } from "./grid";

type Props = { lang: Lang; openFilm: (t: number) => void; filmOpen: boolean };
type SavedTask = { state: Mission; tool: number; undo: Edits[]; redo: Edits[] };
const toolset = [
  { label: c("终点", "Goal"), glyph: MapPin, value: -1 },
  { label: c("障碍", "Block"), glyph: PenLine, value: g.solid },
  { label: c("擦除", "Clear"), glyph: Eraser, value: g.free },
  { label: c("未知", "Unknown"), glyph: Scan, value: g.unknown },
];
const status = [
  [
    c("首次扫描", "First scan"),
    c("底图已保存", "Base saved"),
    c("续建完成", "Extended"),
  ],
  [
    c("快照预览", "Snapshot"),
    c("确认位置", "Place Go2"),
    c("新会话已恢复", "Session restored"),
  ],
  [
    c("目标被占用", "Goal occupied"),
    c("等待框选", "Select area"),
    c("工作副本", "Preview"),
    c("目标可达", "Route found"),
    c("已到达", "Arrived"),
  ],
  [
    c("待补扫", "Missing scans"),
    c("等待检查", "Check needed"),
    c("连通检查未通过", "Disconnected"),
    c("两侧已连接", "Connected"),
    c("已到达", "Arrived"),
  ],
  [c("路径规划", "Planning"), c("已到达", "Arrived")],
];
const note = [
  c(
    "定位通过后才能续建。演示用可见范围模拟激光观测，真实系统还要用实时扫描验证位姿并对齐里程计。",
    "The demo models line of sight. Robonix verifies localization against fresh scans and aligns odometry before extending a saved map.",
  ),
  c(
    "检查点包含位姿图和扫描数据。恢复时先预览，在已经观测到的空地上确认位置，然后重新定位。",
    "A checkpoint holds a pose graph and scans. A preview alone cannot establish the robot’s location. The robot must relocalize in known space.",
  ),
  c(
    "选区只清理工作副本中的旧观测。机器人先在框外已知空地定位，随后进场补扫，将结果另存为新图。",
    "Only the working copy loses old observations inside the selection. Localize outside it, rescan the region and save a new map.",
  ),
  c(
    "这里用两段节点链表示地图两端。实际服务会在最终清理空节点后检查整张位姿图。如果无法连通，不能靠补画一条线保存。",
    "This model uses two chains of observations. The service checks the whole pose graph after pruning empty nodes. Drawing a line on the grid cannot replace a missing graph connection.",
  ),
  c(
    "我实现的编辑器将改动保存为稀疏修订，向导航层发布生效的栅格，保留原始占用图与位姿图。这个演示用 A* 规划，实体墙不可擦除。",
    "My editor stores sparse revisions and publishes an effective navigation grid without overwriting the occupancy files or pose graph. This demo uses A* and protects structural walls.",
  ),
];
const flow = [
  [c("扫前厅", "Scan"), c("换起点", "Relocate"), c("续建", "Extend")],
  [c("预览", "Preview"), c("定位", "Localize"), c("恢复", "Restore")],
  [
    c("移柜", "Move"),
    c("框选", "Select"),
    c("补扫", "Scan"),
    c("另存", "Save"),
    c("到达", "Arrive"),
  ],
  [
    c("补扫", "Scan"),
    c("检查", "Test"),
    c("连通", "Link"),
    c("保存", "Save"),
    c("验证", "Verify"),
  ],
];
const warning = c(
  "请选择已观测的空地，避开墙壁和设备。",
  "Pick known, open floor away from walls and equipment.",
);
const chooseOutside = c(
  "起点要在选框外的已知空地上。",
  "Start on known, free space outside the selection.",
);
const badBox = c(
  "请在会议室内同时框住柜子的新旧位置，或恢复推荐框。",
  "Include both cabinet positions inside the room, or restore the suggested area.",
);
function fresh(index: number): Mission {
  return {
    index,
    step: 0,
    checkpoint: 3,
    placement: null,
    area: g.selection,
    changes: {},
    source: false,
    goal: g.east,
  };
}

function useJourney(filmOpen: boolean) {
  const [progress, setProgress] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const travel = useRef<{
    finish: () => void;
    duration: number;
    elapsed: number;
  } | null>(null);
  const active = progress !== null;
  useLayoutEffect(() => {
    if (!active || paused || filmOpen) return;
    const background = () => {
      if (document.hidden) setPaused(true);
    };
    document.addEventListener("visibilitychange", background);
    let last = 0,
      frame = 0;
    function tick(t: number) {
      const run = travel.current;
      if (!run) return;
      if (last) run.elapsed += Math.min(60, t - last);
      last = t;
      if (run.elapsed >= run.duration) {
        travel.current = null;
        setProgress(null);
        run.finish();
        return;
      }
      setProgress(run.elapsed / run.duration);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", background);
    };
  }, [active, paused, filmOpen]);
  return {
    progress,
    paused,
    toggle: () => setPaused((p) => !p),
    reset: () => {
      travel.current = null;
      setProgress(null);
      setPaused(false);
    },
    play: (length: number, finish: () => void) => {
      if (!length || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        finish();
        return;
      }
      travel.current = {
        finish,
        elapsed: 0,
        duration: Math.min(4600, Math.max(1450, length * 114)),
      };
      setPaused(false);
      setProgress(0);
    },
  };
}
function Task({
  lang,
  index,
  next,
  openFilm,
  finish,
  filmOpen,
  work,
}: {
  work: Map<number, SavedTask>;
  index: number;
  next: () => void;
  finish: (i: number) => void;
} & Props) {
  const z = lang === "zh";
  // Switching experiments keeps the last completed step, never an in-flight animation.
  const [saved] = useState(() => work.get(index));
  const [state, set] = useState(() => saved?.state ?? fresh(index));
  const { step, checkpoint, changes, source } = state;
  const lesson = lessons[index],
    scene = useMemo(() => model(state), [state]);
  const [tool, setTool] = useState(saved?.tool ?? 2);
  const [undo, setUndo] = useState<Edits[]>(saved?.undo ?? []),
    [redo, setRedo] = useState<Edits[]>(saved?.redo ?? []);
  useLayoutEffect(() => {
    work.set(index, { state, tool, undo, redo });
  }, [index, work, state, tool, undo, redo]);
  const [message, setMessage] = useState<Copy | null>(null);
  const { progress, paused, toggle, reset, play } = useJourney(filmOpen);
  const busy = progress !== null,
    grid = index === 4,
    region = index === 2 && step === 1;
  const place = (index < 2 && step === 1) || (index === 2 && step === 2);
  const editable = !busy && ((grid && !source) || region || place);
  const done = step === lesson.steps.length - 1;
  const [explain, action] = lesson.steps[step];
  const needsFix =
    grid && g.cells(g.doorway).some((n) => scene.map[n] !== g.free);
  const routeBlocked = grid && !scene.ready;
  const liveGrid =
    busy && scene.observations
      ? scene.observations[
          Math.floor(progress * (scene.observations.length - 1))
        ]
      : scene.map;
  const known = useMemo(() => g.percent(liveGrid), [liveGrid]);
  const badge = busy
    ? paused
      ? c("已暂停", "Paused")
      : scene.observations
        ? c("正在扫描", "Scanning")
        : c("沿路线导航", "Navigating")
    : routeBlocked
      ? c("路径被阻断", "No route")
      : status[index][step];
  const update = (change: Partial<Mission>) => {
    set((s) => ({ ...s, ...change }));
    setMessage(null);
  };
  const revised = (value: Edits) => {
    if (JSON.stringify(value) === JSON.stringify(changes)) return;
    setUndo((u) => [...u.slice(-49), changes]);
    setRedo([]);
    update({ changes: value, step: 0 });
  };
  function pick(points: number[]) {
    const last = points.at(-1)!;
    if (!editable) return;
    if (region) {
      if (points.length < 2) {
        setMessage(
          c(
            "拖动框选两个位置，或使用推荐框。",
            "Drag around both positions or use the suggested box.",
          ),
        );
        return;
      }
      const area = g.box(points[0], last);
      update({ area });
      if (!g.validSelection(area)) setMessage(badBox);
    } else if (place) {
      if (
        scene.map[last] !== g.free ||
        (index === 2 && g.inside(last, state.area))
      ) {
        setMessage(index === 2 ? chooseOutside : warning);
        return;
      }
      update({ placement: last });
    } else if (grid) {
      if (tool === 0) {
        if (last === g.start || scene.map[last] !== g.free) {
          setMessage(
            c(
              "请在起点以外的可通行位置设置终点。",
              "Choose an open cell other than the start.",
            ),
          );
          return;
        }
        update({ goal: last, step: 0 });
      } else {
        const active = points.filter(
          (n) => g.relocated[n] === g.free && n !== g.start,
        );
        if (!active.length) {
          setMessage(
            c(
              "示意图中的墙、实体家具和起点受到保护。",
              "Structural walls, furniture and the start are protected in this model.",
            ),
          );
          return;
        }
        setMessage(null);
        revised(g.mark(changes, active, toolset[tool].value));
      }
    }
  }
  function advance() {
    if (busy) {
      toggle();
      return;
    }
    if (grid && source) {
      update({ source: false, step: 0 });
      return;
    }
    if (!grid && done) {
      next();
      return;
    }
    if (grid && needsFix && routeBlocked) {
      setTool(1);
      revised(g.mark(changes, g.cells(g.doorway), g.free));
      return;
    }
    if (grid && routeBlocked) {
      setMessage(
        c(
          "没有可走的路线。擦除挡路的格子，或移动终点再试。",
          "No route is available. Erase blocking cells or move the goal.",
        ),
      );
      return;
    }
    if (region && !g.validSelection(state.area)) {
      setMessage(badBox);
      return;
    }
    if (index === 3 && step === 1) {
      update({ step: scene.ready ? 3 : 2 });
      return;
    }
    if ((index === 3 || index === 2) && step === 3 && !scene.ready) {
      setMessage(
        c(
          "地图尚未连通，请重新检查选区。",
          "The connection is incomplete. Check your selection.",
        ),
      );
      return;
    }
    setMessage(null);
    if (grid && done) update({ step: 0 });
    play(scene.motion.length, () => update({ step: grid ? 1 : step + 1 }));
  }
  function restart() {
    reset();
    set(fresh(index));
    setUndo([]);
    setRedo([]);
    setTool(2);
    setMessage(null);
  }
  useEffect(() => {
    if (done && (!grid || scene.ready)) finish(index);
  }, [done, grid, scene.ready, index, finish]);
  const button = busy
    ? paused
      ? z
        ? "继续"
        : "Resume"
      : z
        ? "暂停"
        : "Pause"
    : grid && source
      ? z
        ? "返回导航层"
        : "Back to edits"
      : grid && routeBlocked
        ? needsFix
          ? z
            ? "修正门口误标"
            : "Clear the doorway"
          : z
            ? "检查路径"
            : "Check route"
        : action[lang];
  const currentMessage =
    message?.[lang] ??
    (grid && source
      ? z
        ? "显示原始地图。橙色误标仍存在，编辑记录已保留。"
        : "The original doorway remains blocked. Your edits are preserved."
      : grid && !routeBlocked && !done
        ? z
          ? "蓝色虚线是当前规划路线。试着拖出一排障碍，或点击空地更换终点。"
          : "The dashed line is the planned path. Draw obstacles or tap open floor with the goal tool to replan."
        : explain[lang]);
  const via = grid
    ? z
      ? "我的栅格编辑实现"
      : "My grid editor"
    : z
      ? "地图服务原理"
      : "How the service works";
  return (
    <div
      className="mission-body"
      data-index={index}
      data-step={step}
      data-moving={busy}
      data-paused={paused || filmOpen}
    >
      <div className="workplane">
        <div className="plane-head">
          <span
            role="status"
            className={
              "level-state " +
              (busy
                ? "live"
                : scene.blocked
                  ? "attention"
                  : done || scene.ready
                    ? "pass"
                    : "")
            }
          >
            {badge[lang]}
          </span>
          <span className="plane-metric">
            {grid
              ? scene.plan?.length
                ? z
                  ? "路径 " + (scene.plan.length - 1) + " 步"
                  : scene.plan.length - 1 + " moves"
                : z
                  ? "暂无路径"
                  : "No path"
              : index === 3
                ? z
                  ? "位姿图连通检查"
                  : "Pose graph"
                : index === 2
                  ? z
                    ? "会议室"
                    : "Meeting room"
                  : (z ? "已知区域 " : "Mapped ") + known + "%"}
          </span>
        </div>
        <Plan
          state={state}
          scene={scene}
          progress={progress}
          lang={lang}
          drawing={region || (grid && tool !== 0)}
          enabled={editable}
          onGesture={pick}
        />
        <div className="plane-key" aria-label={z ? "图例" : "Legend"}>
          <span>
            <i className="chart-known" />
            {z ? "空地" : "Free"}
          </span>
          <span>
            <i className="chart-veil" />
            {z ? "未知" : "Unknown"}
          </span>
          <span>
            <i className="chart-route" />
            {index < 2 ? (z ? "轨迹" : "Trace") : z ? "路线" : "Route"}
          </span>
          <span>
            <i className={grid ? "chart-wall" : "chart-observed"} />
            {grid
              ? z
                ? "障碍"
                : "Blocked"
              : index < 2
                ? z
                  ? "扫描"
                  : "Scan"
                : z
                  ? "已走"
                  : "Travelled"}
          </span>
        </div>
        <div className="travel-meter" aria-hidden="true">
          <i
            style={{
              transform: "scaleX(" + (progress ?? (done ? 1 : 0)) + ")",
            }}
          />
        </div>
      </div>
      <div className="mission-card">
        <div className="mission-top">
          <span>
            {z ? "任务 " : "Task "}0{index + 1} <i>/ 05</i>
          </span>
          <button className="replay-map" onClick={restart} type="button">
            <RotateCcw size={15} />
            {z ? "重置" : "Reset"}
          </button>
        </div>
        <h3>{lesson.title[lang]}</h3>
        <p className={message ? "feedback-warn" : ""} aria-live="polite">
          {currentMessage}
        </p>
        {!grid && (
          <ol className="mission-flow" aria-label={z ? "当前进度" : "Progress"}>
            {flow[index].map((s, k) => (
              <li
                key={k}
                data-filled={k <= step}
                aria-current={k === step ? "step" : undefined}
              >
                <span />
                {s[lang]}
              </li>
            ))}
          </ol>
        )}
        {index === 1 && step === 0 && (
          <div className="checkpoint">
            <label htmlFor="snapshot">
              <span>{z ? "检查点" : "Checkpoint"}</span>
              <b>{checkpoint + 1} / 9</b>
            </label>
            <input
              type="range"
              id="snapshot"
              value={checkpoint + 1}
              min="1"
              max="9"
              step="1"
              onChange={(e) => update({ checkpoint: +e.target.value - 1 })}
            />
            <div>
              <small>{z ? "较早" : "Earlier"}</small>
              <small>{z ? "最近" : "Latest"}</small>
            </div>
          </div>
        )}
        {region && (
          <button
            type="button"
            className="suggest"
            onClick={() => update({ area: g.selection })}
          >
            <Scan size={17} />
            {z ? "使用推荐框" : "Use suggested region"}
          </button>
        )}
        {place && !busy && state.placement !== null && (
          <button
            type="button"
            className="suggest"
            onClick={() => update({ placement: null })}
          >
            <MapPin size={16} />
            {z ? "恢复推荐起点" : "Use suggested start"}
          </button>
        )}
        {grid && (
          <div className="map-edit">
            <div className="edit-history">
              <button
                type="button"
                aria-pressed={source}
                disabled={busy}
                onClick={() => update({ source: !source, step: 0 })}
              >
                <Layers2 size={16} />
                {source
                  ? z
                    ? "查看导航层"
                    : "Edits"
                  : z
                    ? "对照原图"
                    : "Original"}
              </button>
              <button
                type="button"
                aria-label={z ? "撤销" : "Undo"}
                title={z ? "撤销" : "Undo"}
                disabled={!undo.length || busy || source}
                onClick={() => {
                  setRedo((r) => [changes, ...r]);
                  update({ changes: undo.at(-1)!, step: 0 });
                  setUndo((u) => u.slice(0, -1));
                }}
              >
                <Undo2 size={17} />
              </button>
              <button
                type="button"
                aria-label={z ? "重做" : "Redo"}
                title={z ? "重做" : "Redo"}
                disabled={!redo.length || busy || source}
                onClick={() => {
                  setUndo((u) => [...u, changes]);
                  update({ changes: redo[0], step: 0 });
                  setRedo((r) => r.slice(1));
                }}
              >
                <Redo2 size={17} />
              </button>
            </div>
            <div
              role="group"
              aria-label={z ? "栅格工具" : "Cell tools"}
              className="paint-tools"
            >
              {toolset.map(({ label, glyph: Icon }, i) => (
                <button
                  type="button"
                  key={label.en}
                  disabled={busy || source}
                  aria-pressed={i === tool}
                  onClick={() => {
                    setTool(i);
                    setMessage(null);
                  }}
                >
                  <Icon size={17} />
                  {label[lang]}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="mission-bottom">
          <button type="button" className="mission-run" onClick={advance}>
            <span>{button}</span>
            {busy ? (
              paused ? (
                <Play size={18} />
              ) : (
                <Pause size={18} />
              )
            ) : done && !grid ? (
              <ChevronRight size={19} />
            ) : (
              <ArrowRight size={19} />
            )}
          </button>
          <button
            type="button"
            className="seek-film"
            onClick={() => {
              if (busy && !paused) toggle();
              openFilm(lesson.time);
            }}
          >
            <Play size={13} fill="currentColor" />
            {grid
              ? z
                ? "影片中的导航验证"
                : "Navigation in the film"
              : z
                ? "观看对应片段"
                : "Watch this chapter"}{" "}
            <span>{timing(lesson.time)}</span>
          </button>
        </div>
      </div>
      <details className="field-note">
        <summary>
          <Info size={16} />
          {via}
          <ChevronRight size={16} />
        </summary>
        <div>
          <p>{note[index][lang]}</p>
          <p>{lesson.record[lang]}</p>
          <External
            className="text-link"
            href={
              "https://github.com/syswonder/service-map-rbnx/" +
              (grid
                ? "pull/40"
                : z
                  ? "blob/main/README.zh-CN.md#slam_toolbox"
                  : "#slam_toolbox")
            }
          >
            {grid
              ? z
                ? "查看我的合并记录"
                : "My merged change"
              : z
                ? "阅读 Robonix 文档"
                : "Robonix documentation"}
            <ExternalLink size={14} />
          </External>
        </div>
      </details>
    </div>
  );
}

export default function Workshop({ lang, openFilm, filmOpen }: Props) {
  const [index, choose] = useState(0);
  const [work] = useState(() => new Map<number, SavedTask>());
  const [achieved, setAchieved] = useState<number[]>([]);
  const [expanded, setExpanded] = useState(false);
  const canvas = useRef<HTMLDivElement>(null);
  const finish = useCallback(
    (n: number) =>
      setAchieved((list) => (list.includes(n) ? list : [...list, n])),
    [],
  );
  const z = lang === "zh";
  useEffect(() => {
    const listen = () =>
      setExpanded(document.fullscreenElement === canvas.current);
    document.addEventListener("fullscreenchange", listen);
    return () => document.removeEventListener("fullscreenchange", listen);
  }, []);
  function select(i: number) {
    choose(i);
    if (expanded) return;
    requestAnimationFrame(() => {
      const lab = canvas.current;
      if (!lab) return;
      const top = lab.getBoundingClientRect().top;
      const bottom =
        lab.querySelector(".mission-run")?.getBoundingClientRect().bottom ?? 0;
      if (top < 0 || bottom > innerHeight - 16)
        lab.scrollIntoView({ block: "start" });
    });
  }
  return (
    <div ref={canvas} className="workshop">
      <div className="mission-line">
        <div
          className="mission-tabs"
          role="group"
          aria-label={z ? "地图任务" : "Map tasks"}
        >
          {lessons.map((item, i) => (
            <button
              type="button"
              key={item.name.en}
              aria-pressed={i === index}
              onClick={() => select(i)}
            >
              <span>
                {achieved.includes(i) ? <Check size={15} /> : "0" + (i + 1)}
              </span>
              {item.name[lang]}
              {achieved.includes(i) && (
                <span className="mission-complete">
                  {z ? " 已完成" : " completed"}
                </span>
              )}
            </button>
          ))}
        </div>
        {document.fullscreenEnabled && (
          <button
            type="button"
            className="expand-map"
            aria-label={
              expanded
                ? z
                  ? "退出全屏"
                  : "Exit full screen"
                : z
                  ? "全屏体验"
                  : "Full screen"
            }
            onClick={() => {
              if (expanded) void document.exitFullscreen();
              else void canvas.current?.requestFullscreen().catch(() => {});
            }}
          >
            {expanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
        )}
      </div>
      <Task
        key={index}
        work={work}
        filmOpen={filmOpen}
        lang={lang}
        index={index}
        openFilm={(time) => {
          if (expanded)
            void document.exitFullscreen().then(() => openFilm(time));
          else openFilm(time);
        }}
        next={() => select(index + 1)}
        finish={finish}
      />
      <div className="model-disclosure">
        <CornerDownRight size={15} />
        {z
          ? "浏览器原理演示 · 使用示意地图和模拟观测，实机与仿真数据见影片。"
          : "Browser simulation with illustrative observations. Watch the film for hardware and simulator results."}
      </div>
    </div>
  );
}
