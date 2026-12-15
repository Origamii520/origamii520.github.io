import { c } from "../data/projects";
import * as g from "./grid";
import { chapters } from "./chapters";
import type { Grid, Rect, Edits } from "./grid";

export const lessons = [
  {
    name: c("增量建图", "Extend"),
    title: c("换个起点，继续建图", "Resume from a different position"),
    time: chapters[2].time,
    record: c(
      "影片中，已知区域由 159.85 m² 增至 253.29 m²。",
      "In the film, mapped area grows from 159.85 to 253.29 m².",
    ),
    steps: [
      [
        c(
          "让 Go2 扫过前厅，保存底图。青色射线遇障即止，灰蓝色是尚未观测的区域。",
          "Scan the lobby and part of the corridor. Range beams stop at obstacles, so space beyond the walls remains unknown.",
        ),
        c("扫描并保存底图", "Scan and save"),
      ],
      [
        c(
          "底图已保存。点选已扫描的空地作为新起点，或沿用蓝色标记。确认位置后，Go2 将越过上次的终点。",
          "Pick any known, free cell or keep the suggested start. After confirming its position, Go2 can scan beyond the old endpoint.",
        ),
        c("确认起点并续建", "Confirm and extend"),
      ],
      [
        c(
          "新观测与旧图重叠，走廊另一端和会议室也进入了地图。续建需要对齐当前位置，无需从上次停下的地方出发。",
          "The scans overlap the old map and reveal the far end and meeting room. The robot needed a verified pose, not the exact spot where it stopped.",
        ),
        c("试试检查点", "Try checkpoints"),
      ],
    ],
  },
  {
    name: c("检查点回退", "Restore"),
    title: c("回到一次可靠的扫描", "Return to a reliable scan"),
    time: chapters[3].time,
    record: c(
      "影片从 9 个检查点中选了第 4 个，恢复后重新扫描会议室。",
      "The film restores checkpoint 4 of 9, then scans the meeting room again.",
    ),
    steps: [
      [
        c(
          "拖动时间轴，对比九个检查点。预览里只有当时的观测，选一份你想保留的地图。",
          "Scrub through nine snapshots. The preview shows observations at that instant. Pick the one you want to keep.",
        ),
        c("恢复所选检查点", "Restore checkpoint"),
      ],
      [
        c(
          "将 Go2 放在这份快照中已知的空地上，再确认位置。恢复会开启一次新的建图会话，原快照仍可使用。",
          "Choose a known, open spot in this snapshot. Confirming placement starts a new session and keeps the original checkpoint.",
        ),
        c("确认位置并补扫", "Confirm and rescan"),
      ],
      [
        c(
          "这次沿会议室内侧补扫，之前被遮住的角落也显现出来。原检查点保持不变，可以换一个起点再试。",
          "The new pass scans inside the room to reveal hidden corners. Your original checkpoint is still intact.",
        ),
        c("试试局部重建", "Try a local rebuild"),
      ],
    ],
  },
  {
    name: c("局部重建", "Rebuild"),
    title: c("移走柜子，原位就能去吗？", "Can Go2 reach the old cabinet spot?"),
    time: chapters[4].time,
    record: c(
      "影片中，同一目标从无法规划变为可达，更新后的规划路线长 4.34 米。",
      "In the film, the formerly blocked goal has a 4.34 m planned route after rebuilding.",
    ),
    steps: [
      [
        c(
          "橙色柜子占着目标位置。先把它移到窗边，看看现实中的变化何时会反映到导航地图上。",
          "An orange cabinet occupies the destination. Move it by the window and check when the change reaches the navigation map.",
        ),
        c("移开橙色柜子", "Move cabinet"),
      ],
      [
        c(
          "旧图仍把原位当成障碍。拖出一个同时覆盖新旧位置的矩形，或使用推荐选区。",
          "The old location is still blocked on the map. Draw a rectangle covering both positions or use the suggested box.",
        ),
        c("预览清除范围", "Preview update"),
      ],
      [
        c(
          "斜纹区只在工作副本中清空。点选框外的已知空地，或沿用推荐起点。先定位，再进入选区采集新观测。",
          "The hatched area is cleared only in a working copy. Choose a known, free point outside it, then drive in and collect new scans.",
        ),
        c("框外定位并补扫", "Localize and rescan"),
      ],
      [
        c(
          "空出来的位置已经可通行。保存新图，再用同一个目标重新规划，原地图会保留。",
          "The former footprint is free. Save a new map and plan to that same goal. The source stays intact.",
        ),
        c("另存地图并导航", "Save and navigate"),
      ],
      [
        c(
          "Go2 到达了原柜位。更新同时记录了柜子的新位置，下一次规划也能绕开它。",
          "Go2 reached the former footprint. Future plans can also avoid the cabinet at its new position.",
        ),
        c("检查走廊连通性", "Test the corridor"),
      ],
    ],
  },
  {
    name: c("走廊补扫", "Bridge"),
    title: c("扫到走廊中央，能保存吗？", "Is half a corridor enough?"),
    time: chapters[5].time,
    record: c(
      "影片里第一次保存被拒绝。补扫到另一侧已知区域后，连通检查通过。",
      "In the film, saving succeeds only after scans reach known space on the far side.",
    ),
    steps: [
      [
        c(
          "这次选区横跨唯一的走廊。两侧的圆点代表保留下来的观测，先从前厅一侧扫到中段。",
          "The selected region cuts across the only corridor. The dots represent retained observations. Scan from the lobby to the middle.",
        ),
        c("补扫到中段", "Scan halfway"),
      ],
      [
        c(
          "新扫描已经覆盖了部分地面。尝试保存，检查清理旧观测后，两侧的位姿节点能否连起来。",
          "Part of the floor is visible again. Try saving to check whether the pose graph would remain connected after obsolete observations are removed.",
        ),
        c("尝试保存", "Try saving"),
      ],
      [
        c(
          "保存被拒绝。新观测只接上了左侧，移除空节点会把图分成两段。保留当前会话，继续穿过选区。",
          "Save rejected. The new observations overlap only the left side. Removing empty nodes would split the graph. Keep this session and scan across.",
        ),
        c("扫到右侧已知区", "Scan through"),
      ],
      [
        c(
          "现在两端都有重叠观测。位姿图可以保持连通，再检查从前厅出发的导航路线。",
          "The new pass overlaps both ends. The graph stays connected. Save and test a route from the lobby.",
        ),
        c("保存并穿越走廊", "Save and cross"),
      ],
      [
        c(
          "Go2 穿过了更新区域。保存检查关心的是位姿图的连接，导航规划关心的是空地是否连续。",
          "Go2 crossed the repaired area. Saving tested links between observations. Path planning checked traversable space.",
        ),
        c("打开栅格编辑器", "Edit the grid"),
      ],
    ],
  },
  {
    name: c("栅格编辑", "Editor"),
    title: c(
      "只改导航层，保留底图",
      "Edit the route without changing the source",
    ),
    time: chapters[6].time,
    record: c(
      "我在 Robonix 实现了可恢复的占用栅格修订。这里简化为本地演示，操作不会写回真实地图。",
      "I implemented reversible occupancy-grid revisions in Robonix. This local example never writes to a robot.",
    ),
    steps: [
      [
        c(
          "门口被误标为障碍。擦掉橙色栅格或一键修正，再试着加障碍、改终点。蓝线会随可通行区域重新计算。",
          "The doorway is falsely blocked. Erase the orange cells or apply the suggested fix. Add obstacles or move the goal to replan the blue route.",
        ),
        c("导航到目标", "Navigate"),
      ],
      [
        c(
          "Go2 已到达。你可以继续更改终点或障碍，在原图和导航层之间切换，检查修改的影响。",
          "Go2 arrived. Change the goal or obstacles, then compare the original map with your revisions.",
        ),
        c("再走一次", "Run again"),
      ],
    ],
  },
] as const;

export type Mission = {
  index: number;
  step: number;
  checkpoint: number;
  placement: number | null;
  area: Rect;
  goal: number;
  changes: Edits;
  source: boolean;
};
export type Scene = {
  map: Grid;
  robot: number | null;
  motion: number[];
  observations?: Grid[];
  plan?: number[];
  goal?: number;
  trace?: number[];
  compare?: boolean;
  box?: Rect;
  origin?: number;
  links?: number[];
  blocked?: boolean;
  ready?: boolean;
};
const joined = [...g.firstHalf, ...g.secondHalf.slice(1)];
const finalPass = g.via(g.bridgeFull, g.start, g.east);
const firstPoint = g.initialRoute[0];
const atEnd = (path: number[]) => path.at(-1)!;
const oldPose = g.id(23, 11);

export function model(m: Mission): Scene {
  const { index: i, step: s, area, placement } = m;
  if (i === 0) {
    if (!s)
      return {
        map: g.sweep[0],
        robot: firstPoint,
        motion: g.initialRoute,
        observations: g.sweep,
        goal: atEnd(g.initialRoute),
      };
    const origin = placement ?? g.resumeAt,
      path = g.extension(origin);
    const observations = g.survey(g.original, path, g.base);
    if (s === 1)
      return {
        map: g.base,
        robot: origin,
        origin,
        trace: g.initialRoute,
        motion: path,
        observations,
        goal: atEnd(path),
      };
    return {
      map: observations.at(-1)!,
      robot: atEnd(path),
      motion: [],
      trace: [...path],
    };
  }
  if (i === 1) {
    const cp = g.checkpoints[m.checkpoint];
    if (s === 0)
      return { map: cp.grid, robot: null, trace: cp.trail, motion: [] };
    const origin = placement ?? cp.at,
      path = g.recover(origin);
    const observations = g.survey(g.original, path, cp.grid);
    if (s === 1)
      return {
        map: cp.grid,
        robot: origin,
        origin,
        motion: path,
        observations,
        goal: atEnd(path),
      };
    return {
      map: atEndGrid(observations),
      robot: atEnd(path),
      trace: path,
      motion: [],
    };
  }
  if (i === 2) {
    if (s <= 1)
      return {
        map: g.original,
        robot: oldPose,
        goal: g.destination,
        motion: [],
        blocked: true,
        box: s === 1 ? area : undefined,
      };
    const preview = g.paint(g.original, area, g.unknown);
    const origin =
      placement ?? (g.inside(g.anchor, area) ? g.id(23, 16) : g.anchor);
    const path = g.regionPath(origin);
    const observations = g.survey(g.relocated, path, preview, 8, area);
    if (s === 2)
      return {
        map: preview,
        robot: origin,
        origin,
        motion: path,
        observations,
        box: area,
      };
    const map = atEndGrid(observations),
      plan = g.route(map, atEnd(path), g.destination);
    return {
      map,
      robot: s === 3 ? atEnd(path) : g.destination,
      goal: g.destination,
      motion: plan,
      plan,
      trace: s === 4 ? plan : undefined,
      ready: !!plan.length,
    };
  }
  if (i === 3) {
    if (!s)
      return {
        map: g.missing,
        robot: g.bridgeStart,
        motion: g.firstHalf,
        observations: g.survey(
          g.relocated,
          g.firstHalf,
          g.missing,
          3.5,
          g.passage,
        ),
        box: g.passage,
        links: [],
      };
    if (s <= 2)
      return {
        map: g.bridgePartial,
        robot: atEnd(g.firstHalf),
        motion: s === 1 ? [] : g.secondHalf,
        observations:
          s === 1
            ? undefined
            : g.survey(
                g.relocated,
                g.secondHalf,
                g.bridgePartial,
                3.5,
                g.passage,
              ),
        links: g.firstHalf,
        box: g.passage,
        trace: g.firstHalf,
        blocked: s === 2,
        ready: g.graphConnected(g.firstHalf),
      };
    return {
      map: g.bridgeFull,
      robot: s === 3 ? g.start : g.east,
      plan: finalPass,
      goal: g.east,
      motion: finalPass,
      trace: s === 4 ? finalPass : undefined,
      links: joined,
      ready: g.graphConnected(joined),
    };
  }
  const map = m.source ? g.noisy : g.editGrid(m.changes);
  const plan = g.route(map, g.start, m.goal);
  return {
    map,
    robot: s === 1 && plan.length ? m.goal : g.start,
    goal: m.goal,
    plan,
    trace: s === 1 ? plan : undefined,
    motion: plan,
    blocked: !plan.length,
    ready: !!plan.length,
  };
}
function atEndGrid(maps: Grid[]) {
  return maps[maps.length - 1];
}
