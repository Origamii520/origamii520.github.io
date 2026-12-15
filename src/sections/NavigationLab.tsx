import { useState } from "react";
import { GitPullRequest, Minus, Plus } from "lucide-react";
import { c, type Lang } from "../data/projects";
import { External } from "../components/Identity";

const notes = [
  {
    title: c(
      "地图上的噪点为什么会让机器人绕路？",
      "Why would a speck on a map cause a detour?",
    ),
    text: c(
      "门口一个误标的障碍格就能挡住通道。我把手工修订单独保存，导航读取修订后的栅格，原始地图仍可还原。",
      "One incorrectly occupied cell can block a doorway. I stored manual edits separately so navigation can use the revised grid while the original map stays intact.",
    ),
    repo: "service-map-rbnx",
    pr: 40,
    action: c("清除噪点", "Clear noise"),
    reset: c("还原噪点", "Restore noise"),
  },
  {
    title: c(
      "探索时，目标点应该落在哪里？",
      "Where should an exploration goal be?",
    ),
    text: c(
      "探索边界可能环绕着未知区域。我让程序先检查候选点是否位于已知空地，再沿着边界寻找合适的接近位置。",
      "An exploration frontier can surround unknown space. I added a check that rejects goals on unknown cells and keeps looking for a known, free approach.",
    ),
    repo: "skill-explore-rbnx",
    pr: 17,
    action: c("改选已知空地", "Choose known space"),
    reset: c("恢复原目标", "Reset goal"),
  },
  {
    title: c(
      "剩余路径为零，真的到了吗？",
      "Does zero path length mean arrival?",
    ),
    text: c(
      "规划失败时，系统也可能返回零。我在导航状态和控制台里补充了解释，保留原始失败原因，让操作者能分清“没有路径”和“已经到达”。",
      "A failed planner can also report zero. I clarified this in navigation status and the dashboard, keeping the original failure reason so operators can distinguish a missing route from arrival.",
    ),
    repo: "robot-unitree-go2",
    pr: 14,
    action: c("查看诊断", "Show diagnosis"),
    reset: c("查看原始值", "Show raw value"),
  },
];

const width = 19,
  height = 9,
  start = 4 * width + 1,
  doorway = 4 * width + 9;
const col = (cell: number) => cell % width;
const row = (cell: number) => Math.floor(cell / width);
const pixel = (cell: number) => [col(cell) * 24 + 12, row(cell) * 24 + 12];

// A small, synthetic four-neighbour illustration. No robot data or remote
// navigation service is used. Recompute the route whenever the grid changes.
function route(blocked: Set<number>, goal: number) {
  const queue = [start],
    parent = new Map([[start, -1]]);
  for (const cell of queue) {
    if (cell === goal) {
      const path = [];
      for (let id = cell; id !== -1; id = parent.get(id)!) path.push(id);
      return path.reverse();
    }
    for (const next of [cell + 1, cell + width, cell - width, cell - 1]) {
      if (
        next < 0 ||
        next >= width * height ||
        Math.abs(col(cell) - col(next)) > 1
      )
        continue;
      if (parent.has(next) || blocked.has(next)) continue;
      parent.set(next, cell);
      queue.push(next);
    }
  }
  return [];
}

function Grid({
  mode,
  changed,
  lang,
}: {
  mode: number;
  changed: boolean;
  lang: Lang;
}) {
  const z = lang === "zh";
  const wall = new Set<number>(),
    blocked = new Set<number>();
  const target = 4 * width + (mode === 1 ? (changed ? 14 : 15) : 17);
  for (let i = 0; i < width * height; i++) {
    const x = col(i),
      y = row(i);
    if (
      (x === 9 && (mode === 2 || (y < 7 && y !== 4))) ||
      (x >= 3 && x <= 5 && (y === 1 || y === 2)) ||
      (x >= 2 && x <= 4 && (y === 6 || y === 7)) ||
      (x >= 12 && x <= 13 && (y < 3 || y === 6)) ||
      (x === 14 && y === 6)
    ) {
      wall.add(i);
      blocked.add(i);
    }
    if (mode === 1 && x >= 15) blocked.add(i);
  }
  if (!mode && !changed) blocked.add(doorway);
  const path = route(blocked, target);
  const status = [
    c(
      "路径长度 · " + (path.length - 1) + " 格",
      "Route · " + (path.length - 1) + " cells",
    ),
    changed
      ? c("目标位于已知空地", "Goal in known free space")
      : c("目标落入未知区域", "Goal in unknown space"),
    changed
      ? c("规划失败，尚未到达", "Planning failed · Not at goal")
      : c("剩余路径 · 0 米", "Remaining path · 0 m"),
  ][mode][lang];
  const [sx, sy] = pixel(start),
    [tx, ty] = pixel(target);
  return (
    <>
      <svg
        className="grid-map"
        viewBox="0 0 456 216"
        role="img"
        aria-label={status}
      >
        <defs>
          <pattern
            id="lattice"
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 24V0H24"
              stroke="#5680bc"
              strokeOpacity=".46"
              strokeWidth=".8"
              fill="none"
            />
            <circle cx="12" cy="12" r="1" fill="#89b1ef" opacity=".35" />
          </pattern>
          <pattern
            id="unknown"
            width="8"
            height="8"
            patternTransform="rotate(45)"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 0V8"
              stroke="#89abd6"
              strokeOpacity=".36"
              strokeWidth="4"
            />
          </pattern>
        </defs>
        <rect
          width="456"
          height="216"
          rx="5"
          fill="url(#lattice)"
          stroke="#80acee"
          strokeOpacity=".2"
        />
        {mode === 1 && (
          <rect x="360" width="96" height="216" fill="url(#unknown)" />
        )}
        {[...wall].map((i) => (
          <rect
            key={i}
            x={24 * col(i) + 1}
            y={24 * row(i) + 1}
            width="22"
            height="22"
            rx="3"
            fill="#49658c"
          />
        ))}
        {mode === 0 && !changed && (
          <g>
            <rect x="217" y="97" rx="3" width="22" height="22" fill="#ffb96e" />
            <path d="m224 104 8 8m0-8-8 8" stroke="#6f3808" strokeWidth="2" />
          </g>
        )}
        {path.length > 0 ? (
          <polyline
            key={String(changed) + mode}
            className="route"
            pathLength="1"
            points={path.map((id) => pixel(id).join(",")).join(" ")}
            fill="none"
            stroke="#5bdeff"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d={"M" + sx + " " + sy + "H" + tx}
            stroke="#ffb96e"
            strokeWidth="2"
            strokeDasharray="4 6"
          />
        )}
        <circle cx={sx} cy={sy} r="12" fill="#60bdff" opacity=".24" />
        <circle
          cx={sx}
          cy={sy}
          r="7"
          stroke="#b1e9ff"
          strokeWidth="2"
          fill="#198dff"
        />
        <circle
          cx={tx}
          cy={ty}
          r="9"
          stroke={path.length ? "#6df7d4" : "#ffb96e"}
          strokeWidth="2.5"
          fill="#102443"
        />
        <circle
          cx={tx}
          cy={ty}
          r="4"
          fill={path.length ? "#6df7d4" : "#ffb96e"}
        />
      </svg>
      <p className="map-status" aria-live="polite">
        <span>{z ? "示意地图" : "Illustrative grid"}</span>
        {status}
      </p>
    </>
  );
}

export function NavigationLab({ lang }: { lang: Lang }) {
  const [mode, setMode] = useState(0);
  const [changed, setChanged] = useState(false);
  const note = notes[mode];
  const z = lang === "zh";
  return (
    <section
      className="navigation-lab"
      id="contributions"
      aria-labelledby="lab-title"
    >
      <div>
        <h3 id="lab-title">{z ? "导航调试手记" : "Navigation field notes"}</h3>
        {notes.map((item, i) => (
          <div key={item.pr} className="note">
            <h4>
              <button
                type="button"
                aria-expanded={i === mode}
                aria-disabled={i === mode}
                aria-controls={"note-" + i}
                onClick={() => {
                  if (i !== mode) {
                    setMode(i);
                    setChanged(false);
                  }
                }}
              >
                {item.title[lang]}
                {i === mode ? <Minus size={17} /> : <Plus size={17} />}
              </button>
            </h4>
            <div id={"note-" + i} hidden={i !== mode}>
              <p>{item.text[lang]}</p>
              <External
                href={
                  "https://github.com/syswonder/" +
                  item.repo +
                  "/pull/" +
                  item.pr
                }
                className="text-link"
              >
                <GitPullRequest size={16} />
                {z ? "已合并" : "Merged"} · {item.repo} #{item.pr}
              </External>
            </div>
          </div>
        ))}
      </div>
      <div className="map-panel">
        <Grid mode={mode} changed={changed} lang={lang} />
        <button type="button" onClick={() => setChanged((value) => !value)}>
          {(changed ? note.reset : note.action)[lang]}
        </button>
      </div>
    </section>
  );
}
