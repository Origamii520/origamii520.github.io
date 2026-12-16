import { memo, useMemo, useRef, useState, type PointerEvent } from "react";
import * as g from "./grid";
import type { Scene } from "./lessons";
import type { Mission } from "./lessons";
import type { Lang } from "../data/projects";

const outline =
  "M40 60H260V300H440V280H280V40H560V280H520V300H600V140H760V420H600V380H260V420H40Z";
const windows = [
  [64, 60, 155],
  [192, 60, 235],
  [305, 40, 410],
  [436, 40, 532],
  [622, 140, 741],
  [303, 380, 384],
  [406, 380, 489],
  [505, 380, 578],
];
const fmt = (n: number) => Math.round(n * 10) / 10;
const cx = (p: number) => g.cell(p).x * 20,
  cy = (p: number) => g.cell(p).y * 20;
const coords = (p: number) => cx(p) + "," + cy(p);
const points = (a: number[]) => a.map(coords).join(" ");
const shape = ([x, y, r, b]: g.Rect) => ({
  x: x * 20,
  y: y * 20,
  width: (r - x) * 20,
  height: (b - y) * 20,
});
const tile = (at: number) => ({
  x: cx(at) - 10,
  y: cy(at) - 10,
  width: 20,
  height: 20,
});
function pathFor(grid: g.Grid, kind: number) {
  // Pack adjacent cells into one path per layer.
  let d = "";
  for (let y = 0; y < g.H; y++) {
    let x = 0;
    while (x < g.W) {
      const k = g.id(x, y);
      if (g.floor[k] !== g.free || grid[k] !== kind) {
        x++;
        continue;
      }
      const start = x;
      while (
        x < g.W &&
        g.floor[g.id(x, y)] === g.free &&
        grid[g.id(x, y)] === kind
      )
        x++;
      const w = (x - start) * 20;
      d += "M" + start * 20 + " " + y * 20 + "h" + w + "v20h-" + w + "Z";
    }
  }
  return d;
}

function Planter({ x, y }: { x: number; y: number }) {
  return (
    <g transform={"translate(" + x + " " + y + ")"}>
      <circle cy="4" r="12" fill="#143d472e" />
      <circle r="11" fill="#fff" />
      {[0, 62, 120, 188, 245, 290].map((r, i) => (
        <ellipse
          key={r}
          cy="-6"
          rx="4.5"
          ry={i % 2 ? 9 : 7}
          transform={"rotate(" + r + ")"}
          fill={["#478c80", "#67aa8a", "#8fbea2"][i % 3]}
        />
      ))}
      <circle r="3" fill="#31695f" />
    </g>
  );
}
function Cabinet({ moved }: { moved: boolean }) {
  return (
    <g className={"orange-cabinet" + (moved ? " shifted" : "")}>
      <rect x="382" y="104" width="36" height="58" rx="4" fill="#8a361f" />
      <rect
        x="382"
        y="99"
        width="36"
        height="58"
        rx="3"
        fill="url(#copper)"
        stroke="#c55d2c"
        strokeWidth="1.6"
      />
      <path
        d="M385 104h30M400 104v50"
        fill="none"
        stroke="#ffdfac"
        strokeWidth="1.4"
      />
      <path
        d="M396 123v10m8 -10v10"
        strokeWidth="2"
        strokeLinecap="round"
        stroke="#82381e"
      />
    </g>
  );
}
const Architecture = memo(function Architecture() {
  return (
    <>
      <defs>
        <pattern
          id="floorTile"
          width="40"
          height="40"
          patternUnits="userSpaceOnUse"
        >
          <rect width="40" height="40" fill="var(--floor)" />
          <path
            d="M40 0H0V40"
            stroke="var(--tile)"
            strokeWidth="1.3"
            fill="none"
          />
        </pattern>
        <pattern
          id="mapGrid"
          width="20"
          height="20"
          patternUnits="userSpaceOnUse"
        >
          <path d="M20 0H0V20" stroke="var(--wall)" opacity=".24" fill="none" />
        </pattern>
        <pattern
          id="pending"
          width="10"
          height="10"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(38)"
        >
          <rect width="10" height="10" fill="var(--unknown)" />
          <path d="M1 0V10" stroke="var(--stripe)" strokeWidth="2" />
        </pattern>
        <pattern
          id="hazard"
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(40)"
        >
          <rect width="8" height="8" fill="#fbe0bb" />
          <path d="M1 0V8" stroke="#cc6836" strokeWidth="3" />
        </pattern>
        <linearGradient id="copper" x1="0" x2="1" y1="0" y2="1">
          <stop stopColor="#ffc16c" />
          <stop offset=".8" stopColor="#f37740" />
        </linearGradient>
        <linearGradient id="carbon" x1="0" y1="0" x2=".65" y2="1">
          <stop stopColor="#557196" />
          <stop offset=".45" stopColor="#213552" />
          <stop offset="1" stopColor="#091d39" />
        </linearGradient>
        <linearGradient id="titanium" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#b9cfe2" />
          <stop offset=".3" stopColor="#fff" />
          <stop offset=".68" stopColor="#edf6ff" />
          <stop offset="1" stopColor="#8eaac6" />
        </linearGradient>
        <radialGradient id="lidar">
          <stop stopColor="#13bfca" stopOpacity=".45" />
          <stop offset="1" stopColor="#15b7ca" stopOpacity=".055" />
        </radialGradient>
        <path id="studio-room" d={outline} />
        <clipPath id="room-clip">
          <use href="#studio-room" />
        </clipPath>
        <filter id="site-shadow" x="-12%" y="-18%" width="130%" height="150%">
          <feDropShadow
            dx="1"
            dy="11"
            stdDeviation="12"
            floodColor="#001739"
            floodOpacity=".21"
          />
        </filter>
        <filter id="bot-shadow" x="-100%" y="-100%" width="300%" height="300%">
          <feDropShadow
            dx="0"
            dy="4"
            stdDeviation="3"
            floodColor="#061b38"
            floodOpacity=".48"
          />
        </filter>
      </defs>
      <use
        href="#studio-room"
        fill="var(--wall-base)"
        filter="url(#site-shadow)"
        stroke="var(--wall-base)"
        strokeWidth="14"
        strokeLinejoin="round"
        transform="translate(0 6)"
      />
      <use
        href="#studio-room"
        fill="url(#floorTile)"
        stroke="var(--wall)"
        strokeWidth="9"
        strokeLinejoin="round"
      />
      <g clipPath="url(#room-clip)">
        <use
          href="#studio-room"
          fill="none"
          stroke="var(--wall-base)"
          strokeWidth="14"
          opacity=".16"
          transform="translate(4,6)"
        />
        <g
          stroke="var(--furniture-line)"
          strokeWidth="1.8"
          fill="var(--furniture)"
        >
          {g.objects.map((bounds, index) => (
            <g key={index}>
              <rect
                {...shape(bounds)}
                rx={index === 4 ? 14 : 6}
                transform="translate(0 4)"
                fill="var(--furniture-line)"
              />
              <rect {...shape(bounds)} rx={index === 4 ? 14 : 6} />
            </g>
          ))}
          <path
            fill="none"
            d="M65 87h50v19H65zM85 87v19m15-19v19M187 126v68m24-68v68m-24-46h24m-24 27h24M309 225v26m24-26v26m23-26v26"
          />
          <rect
            x="489"
            y="116"
            width="22"
            height="68"
            rx="10"
            fill="var(--floor)"
            stroke="none"
          />
          {[111, 138, 165].map((y) => (
            <g key={y}>
              <rect x="471" y={y} width="11" height="22" rx="5" />
              <rect x="518" y={y} width="11" height="22" rx="5" />
            </g>
          ))}
          <path d="M500 143v18m-6-12h12" strokeLinecap="round" />
          <path
            d="M84 251h32m-32 15h32M689 202v35m10-35v35m10-35v35"
            fill="none"
          />
        </g>
        <Planter x={217} y={389} />
        <Planter x={642} y={389} />
        <Planter x={100} y={259} />
        <path
          d="M443 279v-39a39 39 0 0 1 39 39m35 0v-33a33 33 0 0 0-33 33"
          stroke="var(--furniture-line)"
          fill="none"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
      </g>
    </>
  );
});
const Walls = memo(function Walls() {
  return (
    <>
      <use
        href="#studio-room"
        stroke="var(--wall)"
        fill="none"
        strokeWidth="8"
        strokeLinejoin="round"
      />
      <use
        href="#studio-room"
        stroke="var(--wall-glint)"
        fill="none"
        strokeWidth="2"
        strokeLinejoin="round"
        transform="translate(0 -3)"
      />
      {windows.map(([x, y, end]) => (
        <g key={x}>
          <path
            d={"M" + x + " " + y + "H" + end}
            stroke="var(--glass)"
            strokeWidth="5"
          />
          <path
            d={"M" + (x + end) / 2 + " " + (y - 4) + "v8"}
            stroke="var(--wall)"
            strokeWidth="2"
          />
        </g>
      ))}
      <path d="M40 169v90M760 266v97" stroke="var(--glass)" strokeWidth="5" />
    </>
  );
});

const directions = Array.from({ length: 84 }, (_, j) => {
  const angle = (j * Math.PI) / 42;
  return { dx: Math.cos(angle), dy: Math.sin(angle) };
});
function Beams({
  x,
  y,
  map,
  range,
}: {
  x: number;
  y: number;
  map: g.Grid;
  range: number;
}) {
  let poly = "",
    spokes = "",
    dots = "";
  const X = fmt(x * 20),
    Y = fmt(y * 20);
  for (let j = 0; j < 84; j++) {
    const { dx, dy } = directions[j];
    let d = 0.4;
    while (
      d < range &&
      map[g.id(Math.floor(x + dx * d), Math.floor(y + dy * d))] === g.free
    )
      d += 0.16;
    const p = fmt(X + dx * d * 20) + "," + fmt(Y + dy * d * 20);
    poly += p + " ";
    if (j % 4 === 0) spokes += "M" + X + "," + Y + "L" + p;
    if (d < range) dots += "M" + p + "h.01";
  }
  return (
    <g clipPath="url(#room-clip)" pointerEvents="none">
      <polygon points={poly} fill="url(#lidar)" />
      <path d={spokes} stroke="var(--beam)" opacity=".28" strokeWidth="1.2" />
      <path
        d={dots}
        stroke="var(--beam)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </g>
  );
}

function Go2({
  x,
  y,
  heading,
  running,
}: {
  x: number;
  y: number;
  heading: number;
  running: boolean;
}) {
  return (
    <g transform={"translate(" + fmt(x * 20) + " " + fmt(y * 20) + ")"}>
      <circle
        className="bot-halo"
        r="32"
        fill="none"
        stroke="var(--beam)"
        strokeWidth="1.5"
        opacity=".6"
      />
      <g transform={"rotate(" + heading + ")"} filter="url(#bot-shadow)">
        <path
          d="M28-6 37 0 28 6"
          fill="none"
          stroke="var(--track)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {[-1, 1].flatMap((a) =>
          [-1, 1].map((b) => (
            <g key={a + "_" + b} transform={"scale(" + a + " " + b + ")"}>
              <g className={running ? (a === b ? "stride-a" : "stride-b") : ""}>
                <path
                  d="M10 7l4 6 3 6"
                  stroke="#102741"
                  strokeWidth="6.5"
                  fill="none"
                  strokeLinecap="round"
                />
                <rect
                  x="9"
                  y="7"
                  width="8"
                  height="11"
                  rx="3"
                  fill="url(#titanium)"
                  stroke="#324a68"
                  strokeWidth="1.4"
                />
                <circle cx="17" cy="19" r="3.3" fill="#12253d" />
              </g>
            </g>
          )),
        )}
        <rect
          x="-21"
          y="-11"
          width="41"
          height="22"
          rx="7"
          fill="url(#titanium)"
          stroke="#233756"
          strokeWidth="1.5"
        />
        <rect
          x="14"
          y="-9"
          width="10"
          height="18"
          rx="5"
          fill="url(#carbon)"
          stroke="#f5fbff"
          strokeWidth="1.8"
        />
        <path
          d="M20 -4V4"
          stroke="#62e4ff"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <rect
          x="-13"
          y="-7"
          width="21"
          height="14"
          rx="4"
          fill="url(#carbon)"
        />
        <circle r="5.7" fill="#193657" stroke="#637c9b" />
        <circle r="3" fill="#56dbe7" />
      </g>
    </g>
  );
}

// Look into bends by half a cell. Only the yaw is eased, so the
// footprint still visits each cell of the collision-checked path.
function yaw(path: number[], k: number) {
  const a = g.cell(path[k]),
    b = g.cell(path[k + 1]);
  return Math.atan2(b.y - a.y, b.x - a.x);
}
function headingAt(path: number[], time: number) {
  if (path.length < 2) return 0;
  const pivot = Math.round(time);
  const start = yaw(path, Math.max(0, pivot - 1));
  const end = yaw(path, Math.min(path.length - 2, pivot));
  const t = time - pivot + 0.5;
  const delta = Math.atan2(Math.sin(end - start), Math.cos(end - start));
  return ((start + delta * t * t * (3 - 2 * t)) * 180) / Math.PI;
}

type Input = {
  scene: Scene;
  state: Mission;
  progress: number | null;
  lang: Lang;
  drawing: boolean;
  enabled: boolean;
  onGesture: (cells: number[]) => void;
};
export function Plan({
  scene,
  state,
  progress,
  lang,
  drawing,
  enabled,
  onGesture,
}: Input) {
  const z = lang === "zh",
    moving = progress !== null;
  const [cursor, setCursor] = useState<number | null>(null);
  const [corner, setCorner] = useState<number | null>(null);
  const [draft, setDraft] = useState<number[]>([]);
  const stroke = useRef<number[]>([]);
  const svg = useRef<SVGSVGElement>(null);
  const { index, step } = state;
  const route = scene.motion;
  const travel = (progress ?? 0) * Math.max(0, route.length - 1),
    at = Math.floor(travel);
  const origin = moving ? route[at] : scene.robot;
  const map = moving && scene.observations ? scene.observations[at] : scene.map;
  const fog = useMemo(() => pathFor(map, g.unknown), [map]);
  const a = g.cell(origin ?? g.start);
  const b = g.cell((moving ? route[at + 1] : route[1]) ?? origin ?? g.start);
  const fraction = travel - at,
    p = { x: a.x + (b.x - a.x) * fraction, y: a.y + (b.y - a.y) * fraction };
  const onTrace =
    !moving && scene.trace?.length && scene.trace.at(-1) === origin;
  const heading = onTrace
    ? headingAt(scene.trace!, scene.trace!.length - 1)
    : headingAt(route, travel);
  const trace = moving
    ? points(route.slice(0, at + 1)) + " " + fmt(p.x * 20) + "," + fmt(p.y * 20)
    : points(scene.trace || []);
  const work =
    index === 2 && step === 1 && draft.length
      ? g.box(draft[0], draft.at(-1)!)
      : corner !== null && cursor !== null
        ? g.box(corner, cursor)
        : scene.box;
  const moved = index > 2 || (index === 2 && step > 0);
  const links = scene.links
    ? moving && step < 3
      ? [...scene.links, ...route.slice(0, at + 1)]
      : scene.links
    : null;
  const correcting = index === 4;
  const coordinate = (e: PointerEvent<SVGSVGElement>) => {
    const el = svg.current!,
      local = new DOMPoint(e.clientX, e.clientY).matrixTransform(
        el.getScreenCTM()!.inverse(),
      );
    const u = Math.floor(local.x / 20),
      v = Math.floor(local.y / 20);
    return u >= 0 && u < g.W && v >= 0 && v < g.H ? g.id(u, v) : null;
  };
  const commit = () => {
    if (stroke.current.length && enabled) onGesture(stroke.current);
    stroke.current = [];
    setDraft([]);
  };
  const cancel = () => {
    stroke.current = [];
    setDraft([]);
  };
  return (
    <svg
      ref={svg}
      viewBox="0 0 800 480"
      className={
        "floor-plan" +
        (enabled ? " can-pick" : "") +
        (drawing && enabled ? " draw-plan" : "")
      }
      role={enabled ? "application" : "img"}
      {...{ tabindex: enabled ? 0 : undefined }}
      aria-label={
        enabled && index === 2 && step === 1
          ? z
            ? "用方向键移动光标，按回车标记第一个角，再按回车框选区域。"
            : "Move with arrows. Press Enter on each of two opposite corners."
          : enabled
            ? z
              ? "互动室内地图，可用方向键移动光标，回车选择。"
              : "Interactive floor plan. Use arrows and Enter to select a cell."
            : z
              ? "前厅、走廊与会议室的建图示意"
              : "Floor plan with a lobby, corridor and meeting room"
      }
      onKeyDown={(e) => {
        if (!enabled) return;
        const current =
          cursor ??
          scene.origin ??
          (index === 4 ? g.id(25, 17) : index === 2 ? g.id(14, 4) : g.start);
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          if (index === 2 && step === 1) {
            if (corner === null) {
              setCorner(current);
              setCursor(current);
              return;
            }
            onGesture([corner, current]);
            setCorner(null);
          } else onGesture([current]);
          return;
        }
        if (e.key === "Escape") {
          cancel();
          setCursor(null);
          setCorner(null);
          return;
        }
        const dir: Record<string, number> = {
          ArrowLeft: -1,
          ArrowRight: 1,
          ArrowDown: g.W,
          ArrowUp: -g.W,
        };
        if (!dir[e.key]) return;
        e.preventDefault();
        const n = current + dir[e.key];
        if (n >= 0 && n < g.size && Math.abs((current % g.W) - (n % g.W)) <= 1)
          setCursor(n);
      }}
      onBlur={() => {
        setCorner(null);
        setCursor(null);
      }}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0 || !enabled) return;
        const pos = coordinate(e);
        if (pos === null) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setCorner(null);
        setCursor(null);
        stroke.current = [pos];
        setDraft(stroke.current);
      }}
      onPointerMove={(e) => {
        if (
          !enabled ||
          !drawing ||
          !e.currentTarget.hasPointerCapture(e.pointerId) ||
          !stroke.current.length
        )
          return;
        const next = coordinate(e),
          last = stroke.current.at(-1)!;
        if (next === null || next === last) return;
        stroke.current =
          index === 2
            ? [stroke.current[0], next]
            : Array.from(new Set([...stroke.current, ...g.line(last, next)]));
        setDraft(stroke.current);
      }}
      onPointerUp={(e) => {
        if (e.isPrimary && e.currentTarget.hasPointerCapture(e.pointerId))
          commit();
      }}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
    >
      <Architecture />
      <g clipPath="url(#room-clip)">
        <Cabinet moved={moved} />
        {index <= 1 && <path d={fog} fill="var(--fog)" opacity=".88" />}
        {index >= 2 && <path d={fog} fill="url(#pending)" />}
        {index === 2 && (step === 1 || step === 2) && !moving && (
          <rect
            {...shape(g.oldCabinet)}
            rx="4"
            fill={step === 1 ? "url(#hazard)" : "none"}
            stroke="#ba5525"
            strokeWidth="2"
            strokeDasharray="5 4"
          />
        )}
        {work && (
          <rect
            {...shape(work)}
            fill="#e7953011"
            stroke="var(--mark)"
            strokeWidth="3"
            strokeDasharray="7 5"
            rx="3"
          />
        )}
        {correcting && (
          <>
            <use href="#studio-room" fill="url(#mapGrid)" />
            <path
              d={g.floorCells
                .filter((k) => g.relocated[k] === g.free && map[k] === g.solid)
                .map(
                  (k) =>
                    "M" + (cx(k) - 9.5) + " " + (cy(k) - 9.5) + "h19v19h-19Z",
                )
                .join("")}
              fill="url(#hazard)"
              stroke="#c56532"
              strokeWidth="1"
            />
            {!state.source &&
              Object.keys(state.changes)
                .map(Number)
                .filter((k) => map[k] === g.free)
                .map((k) => (
                  <rect
                    key={k}
                    {...tile(k)}
                    fill="#17b69555"
                    stroke="var(--teal)"
                  />
                ))}
          </>
        )}
      </g>
      <Walls />
      {links && (
        <g className="link-net">
          {[g.westChain, g.eastChain, links].map((chain, i) => (
            <g
              key={i}
              stroke={i === 2 ? "var(--teal)" : "var(--wall)"}
              strokeWidth="3"
              fill="var(--floor)"
            >
              <polyline points={points(chain)} fill="none" />
              {chain.map((k, j) => (
                <circle key={j} cx={cx(k)} cy={cy(k)} r="4" />
              ))}
            </g>
          ))}
        </g>
      )}
      {origin !== null && index < 4 && (index !== 2 || step === 2) && (
        <Beams
          x={p.x}
          y={p.y}
          range={index === 3 ? 3.5 : index === 2 ? 8 : 6.8}
          map={index < 2 ? g.original : g.relocated}
        />
      )}
      <g className="road-labels" textAnchor="middle">
        <text x="144" y="390">
          {z ? "前厅" : "Lobby"}
        </text>
        <text x="387" y="220">
          {z ? "会议室" : "Meeting"}
        </text>
        <text x="690" y="182">
          {z ? "东厅" : "East"}
        </text>
      </g>
      {scene.plan && scene.plan.length > 0 && (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polyline
            points={points(scene.plan)}
            stroke="var(--floor)"
            strokeWidth="10"
          />
          <polyline
            points={points(scene.plan)}
            stroke="var(--track)"
            strokeWidth="5.5"
            strokeDasharray="9 9"
          />
        </g>
      )}
      {trace.length > 0 && (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polyline points={trace} stroke="var(--floor)" strokeWidth="9" />
          <polyline
            points={trace}
            stroke={scene.plan ? "var(--teal)" : "var(--track)"}
            strokeWidth="5"
          />
        </g>
      )}
      {scene.goal !== undefined && (
        <g
          transform={"translate(" + cx(scene.goal) + " " + cy(scene.goal) + ")"}
        >
          <circle
            r="22"
            className="goal-ring"
            fill="none"
            stroke={scene.blocked ? "#ec6f47" : "var(--track)"}
            strokeWidth="2"
          />
          <circle
            r="13"
            fill={scene.blocked ? "#cf5124" : "#244ff0"}
            stroke="white"
            strokeWidth="3"
          />
          {scene.blocked ? (
            <path
              d="M-4 -4 4 4M4 -4 -4 4"
              stroke="white"
              strokeWidth="3"
              strokeLinecap="round"
            />
          ) : (
            <circle r="4.5" fill="white" />
          )}
        </g>
      )}
      {origin !== null && (
        <Go2 key="go2" {...p} heading={heading} running={moving} />
      )}
      {draft.length > 0 &&
        index === 4 &&
        draft.map((n) => (
          <rect key={n} {...tile(n)} fill="var(--track)" opacity=".48" />
        ))}
      {draft.length > 0 && (
        <circle
          className="pick-pulse"
          cx={cx(draft[0])}
          cy={cy(draft[0])}
          r="17"
          fill="none"
          stroke="var(--track)"
          strokeWidth="3"
          pointerEvents="none"
        />
      )}
      {enabled && cursor !== null && (
        <rect
          {...tile(cursor)}
          stroke="var(--track)"
          strokeWidth="3"
          fill="none"
        />
      )}
    </svg>
  );
}
