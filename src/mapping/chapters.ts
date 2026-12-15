import { c } from "../data/projects";

export const chapters = [
  { time: 0, label: c("实机走廊往返", "Go2 in the corridor") },
  { time: 66.5, label: c("从零建图", "First scan") },
  { time: 80.5, label: c("增量建图", "Continue on a base map") },
  { time: 100.375, label: c("检查点回退", "Restore a checkpoint") },
  { time: 121.375, label: c("会议室局部重建", "Rescan the meeting room") },
  { time: 146.5, label: c("走廊补扫与连通检查", "Reconnect the corridor") },
  { time: 162.375, label: c("导航验证", "Navigation tests") },
];
export function chapterAt(t: number) {
  let i = 0;
  while (i < chapters.length - 1 && t >= chapters[i + 1].time) i++;
  return i;
}
export const timing = (t: number) =>
  String(Math.floor(t / 60)).padStart(2, "0") +
  ":" +
  String(Math.floor(t % 60)).padStart(2, "0");
