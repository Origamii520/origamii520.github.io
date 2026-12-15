// A small deterministic teaching model. Coordinates are cells, not metres.
// This runs locally and never publishes a command to a robot.
export const W = 40,
  H = 24,
  size = W * H;
export const unknown = 0,
  free = 1,
  solid = 2;
export type Grid = Uint8Array;
export type Rect = [number, number, number, number];
export type Point = { x: number; y: number };
export const id = (x: number, y: number) => x + W * y;
export const cell = (a: number): Point => ({
  x: (a % W) + 0.5,
  y: Math.floor(a / W) + 0.5,
});
export const inside = (a: number, [l, t, r, b]: Rect) =>
  a % W >= l && a % W < r && a >= t * W && a < b * W;
export const box = (a: number, b: number): Rect => {
  const x = a % W,
    y = Math.floor(a / W),
    u = b % W,
    v = Math.floor(b / W);
  return [
    Math.min(x, u),
    Math.min(y, v),
    Math.max(x, u) + 1,
    Math.max(y, v) + 1,
  ];
};
export function cells(rect: Rect) {
  const items: number[] = [];
  for (let y = rect[1]; y < rect[3]; y++)
    for (let x = rect[0]; x < rect[2]; x++) items.push(id(x, y));
  return items;
}
export const oldCabinet: Rect = [19, 5, 21, 8];
export const newCabinet: Rect = [15, 5, 17, 8];
export const selection: Rect = [14, 4, 22, 9];
export const passage: Rect = [15, 15, 24, 19];
export const doorway: Rect = [25, 15, 26, 19];
export const start = id(7, 17),
  east = id(34, 16),
  anchor = id(22, 10),
  destination = id(19, 6);
export const halls: Rect[] = [
  [2, 3, 13, 21],
  [13, 15, 30, 19],
  [14, 2, 28, 14],
  [22, 14, 26, 15],
  [30, 7, 38, 21],
];
export const objects: Rect[] = [
  [3, 4, 6, 6],
  [9, 6, 11, 10],
  [4, 12, 6, 14],
  [10, 19, 12, 20],
  [24, 5, 26, 10],
  [15, 11, 18, 13],
  [34, 10, 36, 12],
  [31, 19, 33, 20],
];
export function paint(grid: Grid, r: Rect, value: number) {
  const out = grid.slice();
  for (const i of cells(r)) out[i] = value;
  return out;
}
const room = new Uint8Array(size).fill(solid);
for (const rect of halls) for (const i of cells(rect)) room[i] = free;
export const floor = room;
export const floorCells = Array.from({ length: size }, (_, n) => n).filter(
  (i) => floor[i] === free,
);
const furnished = room.slice();
for (const item of objects) for (const i of cells(item)) furnished[i] = solid;
export const original = paint(furnished, oldCabinet, solid);
export const relocated = paint(furnished, newCabinet, solid);
export const noisy = paint(relocated, doorway, solid);
export const missing = paint(relocated, passage, unknown);
export const validSelection = (area: Rect) =>
  [...cells(oldCabinet), ...cells(newCabinet)].every((i) => inside(i, area)) &&
  area[0] >= 14 &&
  area[2] <= 28 &&
  area[1] >= 2 &&
  area[3] <= 14;
const inBounds = (x: number, y: number) => x >= 0 && x < W && y >= 0 && y < H;
const directions = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

// A* with an octile heuristic. Unknown cells are never traversable, and
// diagonal moves require both adjacent orthogonal cells to be clear.
export function route(grid: Grid, from: number, to: number): number[] {
  if (grid[from] !== free || grid[to] !== free) return [];
  const open = new Set([from]);
  const prev = new Int32Array(size).fill(-1);
  const g = new Float32Array(size).fill(Infinity);
  const f = new Float32Array(size).fill(Infinity);
  g[from] = f[from] = 0;
  while (open.size) {
    let a = -1,
      best = Infinity;
    for (const q of open)
      if (f[q] < best) {
        a = q;
        best = f[q];
      }
    if (a === to) {
      const path = [];
      for (let k = a; k !== -1; k = prev[k]) path.push(k);
      return path.reverse();
    }
    open.delete(a);
    const x = a % W,
      y = Math.floor(a / W);
    for (const [dx, dy] of directions) {
      const n = id(x + dx, y + dy);
      if (!inBounds(x + dx, y + dy) || grid[n] !== free) continue;
      if (
        dx &&
        dy &&
        (grid[id(x + dx, y)] !== free || grid[id(x, y + dy)] !== free)
      )
        continue;
      const cost = g[a] + (dx && dy ? 14 : 10);
      if (cost >= g[n]) continue;
      const u = Math.abs((n % W) - (to % W)),
        v = Math.abs(Math.floor(n / W) - Math.floor(to / W));
      g[n] = cost;
      prev[n] = a;
      f[n] = cost + 10 * Math.max(u, v) + 4 * Math.min(u, v);
      open.add(n);
    }
  }
  return [];
}
export function via(grid: Grid, ...stops: number[]) {
  const path = stops.slice(0, 1);
  for (let k = 1; k < stops.length; k++) {
    const part = route(grid, stops[k - 1], stops[k]);
    if (!part.length) return [];
    path.push(...part.slice(1));
  }
  return path;
}

const beams = Array.from({ length: 144 }, (_, k) => {
  const a = (k * 2 * Math.PI) / 144;
  return [Math.cos(a), Math.sin(a)];
});
// Simulated 2D range observations. A wall or cabinet stops the beam.
// Live coverage and the cached checkpoint copies share no mutable buffers.
export function scan(
  grid: Grid,
  at: number,
  known: Grid,
  range = 6.8,
  limit?: Rect,
) {
  const next = known.slice();
  const p = cell(at);
  for (const [cos, sin] of beams) {
    for (let d = 0; d <= range; d += 0.2) {
      const x = Math.floor(p.x + cos * d),
        y = Math.floor(p.y + sin * d);
      if (!inBounds(x, y)) break;
      const k = id(x, y);
      if (!limit || inside(k, limit)) next[k] = grid[k];
      if (grid[k] === solid) break;
    }
  }
  return next;
}
export function survey(
  grid: Grid,
  path: number[],
  seed: Grid,
  range = 6.8,
  limit?: Rect,
) {
  const known: Grid[] = [];
  for (const at of path)
    known.push(scan(grid, at, known[known.length - 1] || seed, range, limit));
  return known;
}
export const percent = (grid: Grid) =>
  Math.round(
    (100 * floorCells.filter((n) => grid[n] !== unknown).length) /
      floorCells.length,
  );
export const initialRoute = via(
  original,
  id(7, 6),
  id(7, 14),
  start,
  id(17, 17),
);
export const blank = new Uint8Array(size);
export const sweep = survey(original, initialRoute, blank);
export const base = sweep.at(-1)!;
export const resumeAt = id(9, 17);
export function extension(from = resumeAt) {
  return via(
    original,
    from,
    id(17, 17),
    east,
    id(33, 13),
    id(33, 17),
    id(23, 17),
    id(23, 11),
    id(22, 8),
  );
}
const extendedPath = extension();
const snapshots = survey(original, extendedPath, base);
export const checkpoints = [0, 0.12, 0.25, 0.42, 0.54, 0.65, 0.74, 0.87, 1].map(
  (position) => {
    const k = Math.round((extendedPath.length - 1) * position);
    return {
      at: extendedPath[k],
      grid: snapshots[k].slice(),
      trail: extendedPath.slice(0, k + 1),
    };
  },
);
export const recover = (from: number) =>
  via(
    original,
    from,
    id(23, 17),
    anchor,
    id(21, 9),
    id(22, 4),
    id(16, 3),
    id(16, 9),
    id(22, 10),
    id(26, 11),
  );
export const regionPath = (from: number) =>
  via(relocated, from, id(21, 9), id(18, 9), id(18, 5), id(21, 4), id(22, 10));
export const bridgeStart = id(13, 17),
  bridgeEnd = id(26, 17);
export const firstHalf = via(relocated, bridgeStart, id(18, 17));
export const secondHalf = via(relocated, id(18, 17), bridgeEnd);
export const bridgePartial = survey(
  relocated,
  firstHalf,
  missing,
  3.5,
  passage,
).at(-1)!;
export const bridgeFull = survey(
  relocated,
  secondHalf,
  bridgePartial,
  3.5,
  passage,
).at(-1)!;

// A reduced pose graph for the corridor lesson. Keep old nodes in the
// working preview. When checking a save, remove empty observations and
// require the new visit to overlap both retained pieces. No synthetic
// connection is inserted just because the floor looks continuous.
export const westChain = Array.from({ length: 8 }, (_, i) => id(7 + i, 17));
export const eastChain = Array.from({ length: 11 }, (_, i) => id(24 + i, 17));
export function graphConnected(observed: number[]) {
  const links = new Map<number, Set<number>>();
  const edge = (u: number, v: number) => {
    if (!links.has(u)) links.set(u, new Set());
    links.get(u)!.add(v);
  };
  for (const seq of [westChain, eastChain, observed]) {
    for (let k = 1; k < seq.length; k++) {
      const a = seq[k - 1],
        b = seq[k];
      if (Math.abs(a - b) !== 1) continue;
      edge(a, b);
      edge(b, a);
    }
  }
  const seen = new Set([westChain[0]]);
  for (const a of seen) for (const b of links.get(a) || []) seen.add(b);
  return seen.has(eastChain.at(-1)!);
}

export type Edits = Record<number, number>;
export function editGrid(changes: Edits) {
  const grid = noisy.slice();
  for (const [pos, value] of Object.entries(changes)) grid[Number(pos)] = value;
  return grid;
}
export function mark(changes: Edits, points: number[], value: number) {
  const updated = { ...changes };
  for (const n of points) {
    if (n === start || relocated[n] !== free) continue;
    if (noisy[n] === value) delete updated[n];
    else updated[n] = value;
  }
  return updated;
}
export function line(a: number, b: number) {
  const p = cell(a),
    q = cell(b);
  const n = Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y));
  const result = [a];
  for (let i = 1; i <= n; i++)
    result.push(
      id(
        Math.floor(p.x + ((q.x - p.x) * i) / n),
        Math.floor(p.y + ((q.y - p.y) * i) / n),
      ),
    );
  return result;
}
