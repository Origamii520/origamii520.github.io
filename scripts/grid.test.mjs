import { test } from "node:test";
import assert from "node:assert/strict";
import * as g from "../src/mapping/grid.ts";

const go = (grid) => g.route(grid, g.start, g.east);
const valid = (grid, path) => {
  assert.ok(path.length);
  for (const [k, n] of path.entries()) {
    assert.equal(grid[n], g.free);
    if (!k) continue;
    const p = path[k - 1],
      a = g.cell(p),
      b = g.cell(n);
    assert.equal(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), 1);
    if (a.x !== b.x && a.y !== b.y) {
      assert.equal(grid[p + b.x - a.x], g.free);
      assert.equal(grid[n + a.x - b.x], g.free);
    }
  }
};
test("unknown cells and diagonal corner cutting are forbidden", () => {
  const a = g.id(3, 5),
    b = g.id(4, 6);
  const floor = g.blank.slice();
  floor[a] = floor[b] = g.free;
  assert.deepEqual(g.route(floor, a, b), []);
  floor[a + 1] = g.solid;
  floor[a + g.W] = g.free;
  assert.deepEqual(g.route(floor, a, b), [a, a + g.W, b]);
  floor[a + 1] = g.free;
  assert.deepEqual(g.route(floor, a, b), [a, b]);
  assert.deepEqual(g.route(floor, a, a), [a]);
  assert.deepEqual(g.route(floor, a, g.east), []);
  assert.deepEqual(g.route(floor, -1, a), []);
});
test("beams respect occlusion, and extending a map preserves all earlier observations", () => {
  const panel = g.paint(
    new Uint8Array(g.size).fill(g.free),
    [8, 0, 9, g.H],
    g.solid,
  );
  const known = g.scan(panel, g.id(6, 6), g.blank);
  assert.equal(known[g.id(8, 6)], g.solid);
  assert.equal(known[g.id(9, 6)], g.unknown);
  assert.ok(g.blank.every((v) => v === g.unknown));
  valid(g.original, g.initialRoute);
  for (const n of g.floorCells.filter((i) => g.base[i] === g.free))
    valid(g.original, g.extension(n));
  const ext = g.survey(g.original, g.extension(), g.base).at(-1);
  assert.ok(g.percent(g.base) < g.percent(ext));
  for (const n of g.floorCells)
    if (g.base[n] !== g.unknown) assert.equal(ext[n], g.base[n]);
});
test("restoring any of nine snapshots leaves all checkpoint buffers untouched", () => {
  assert.equal(g.checkpoints.length, 9);
  const before = g.checkpoints.map((cp) => cp.grid.slice());
  for (const [i, cp] of g.checkpoints.entries()) {
    assert.equal(cp.at, cp.trail.at(-1));
    assert.equal(cp.grid[cp.at], g.free);
    if (i) assert.ok(g.percent(cp.grid) >= g.percent(before[i - 1]));
    const path = g.recover(cp.at);
    valid(g.original, path);
    const fresh = g.survey(g.original, path, cp.grid).at(-1);
    assert.ok(g.percent(fresh) >= g.percent(cp.grid));
    fresh.fill(g.solid);
  }
  assert.deepEqual(
    g.checkpoints.map((cp) => cp.grid),
    before,
  );
});
test("regional updates preserve every outside cell and expose the former cabinet goal", () => {
  assert.ok(!g.validSelection(g.oldCabinet));
  assert.ok(!g.validSelection(g.newCabinet));
  assert.ok(!g.validSelection([2, 2, 28, 15]));
  assert.ok(g.validSelection(g.selection));
  assert.deepEqual(g.box(g.id(21, 8), g.id(14, 4)), g.selection);
  assert.deepEqual(g.route(g.original, g.anchor, g.destination), []);
  for (const area of [g.selection, [15, 5, 21, 8], [14, 2, 28, 14]]) {
    const origin = g.inside(g.anchor, area) ? g.id(23, 16) : g.anchor;
    const path = g.regionPath(origin);
    valid(g.relocated, path);
    const work = g.paint(g.original, area, g.unknown);
    const updated = g.survey(g.relocated, path, work, 8, area).at(-1);
    for (const n of g.floorCells)
      if (!g.inside(n, area)) assert.equal(g.original[n], updated[n]);
    for (const n of g.cells(g.newCabinet)) assert.notEqual(updated[n], g.free);
    for (const n of g.cells(g.oldCabinet)) assert.equal(updated[n], g.free);
    valid(updated, g.route(updated, path.at(-1), g.destination));
  }
  assert.equal(g.original[g.destination], g.solid);
});
test("route checks and pose-graph save checks are independent", () => {
  const full = [...g.firstHalf, ...g.secondHalf.slice(1)];
  assert.ok(!g.graphConnected(g.firstHalf));
  assert.ok(!g.graphConnected(g.secondHalf));
  assert.ok(!g.graphConnected(full.filter((n) => n !== g.id(18, 17))));
  assert.ok(g.graphConnected(full));
  assert.deepEqual(go(g.bridgePartial), []);
  valid(g.bridgeFull, go(g.bridgeFull));
  valid(g.relocated, go(g.relocated));
});
test("edits are sparse and reversible, and interpolation cannot punch through walls", () => {
  assert.deepEqual(go(g.noisy), []);
  assert.deepEqual(
    g.mark({}, [0, g.start, ...g.cells(g.newCabinet)], g.free),
    {},
  );
  const fixed = g.mark({}, g.cells(g.doorway), g.free);
  const effective = g.editGrid(fixed);
  assert.equal(Object.keys(fixed).length, 4);
  assert.equal(go(effective).length, 28);
  valid(effective, go(effective));
  const barrier = g.line(g.id(18, 14), g.id(18, 19));
  for (const kind of [g.unknown, g.solid]) {
    const blocked = g.mark(fixed, barrier, kind);
    assert.deepEqual(go(g.editGrid(blocked)), []);
    assert.deepEqual(g.mark(blocked, barrier, g.free), fixed);
  }
  assert.deepEqual(g.mark(fixed, g.cells(g.doorway), g.solid), {});
  assert.deepEqual(go(g.noisy), []);
});
