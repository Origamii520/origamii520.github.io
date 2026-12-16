import { Joint, Vec3 } from "./math";

// Mesh generation runs synchronously once per context, on the render worker.
// Lower tessellation keeps the same joints and materials on small GPUs.
export let economical = false;
export function detailMode(limited: boolean) {
  economical = limited;
}
export type DynamicTexture = {
  source: HTMLCanvasElement | OffscreenCanvas;
  needsUpdate: boolean;
};
export class Finish {
  color: number;
  opacity: number;
  map?: DynamicTexture;
  constructor(
    options: { color?: number; map?: DynamicTexture; opacity?: number } = {},
    public roughness = 0,
    public metalness = 0,
  ) {
    this.color = options.color ?? 0xffffff;
    this.map = options.map;
    this.opacity = options.opacity ?? 1;
  }
  setColor(value: number) {
    this.color = value;
  }
}

export class Surface {
  positions: number[] = [];
  normals: number[] = [];
  uv: number[] = [];
  indices: number[] = [];
  // The lofted shells share their vertex rings. Average triangle normals
  // weighted by area, so that narrow bevels do not leave a visible seam.
  smooth() {
    const { positions: p, normals: n, indices: idx } = this;
    n.length = p.length;
    n.fill(0);
    const e = new Vec3(),
      f = new Vec3(),
      face = new Vec3();
    for (let i = 0; i < idx.length; i += 3) {
      const a = 3 * idx[i],
        b = 3 * idx[i + 1],
        c = 3 * idx[i + 2];
      e.set(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]);
      f.set(p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]);
      face.crossVectors(e, f);
      for (let j = i; j < i + 3; j++) {
        const offset = idx[j] * 3;
        n[offset] += face.x;
        n[offset + 1] += face.y;
        n[offset + 2] += face.z;
      }
    }
    for (let i = 0; i < n.length; i += 3) {
      const len = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
      n[i] /= len;
      n[i + 1] /= len;
      n[i + 2] /= len;
    }
    return this;
  }
  patch(
    nx: number,
    ny: number,
    vertex: (u: number, v: number, i: number, j: number) => void,
  ) {
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const k = this.positions.length / 3;
        vertex(i / nx, j / ny, i, j);
        if (i && j)
          this.indices.push(
            k - nx - 2,
            k - nx - 1,
            k - 1,
            k - nx - 1,
            k,
            k - 1,
          );
      }
    return this;
  }
}

export class Piece extends Joint {
  constructor(
    public geometry: Surface,
    public material: Finish,
  ) {
    super();
  }
}

export function plane(w: number, h: number, nx = 1, ny = 1, visor = false) {
  const g = new Surface();
  return g.patch(nx, ny, (u, v) => {
    const x = w * (u - 0.5),
      y = h * (v - 0.5);
    if (visor) g.positions.push(-0.548 + 0.19 * x * x + 0.29 * y * y, y, x);
    else g.positions.push(x, y, 0);
    g.uv.push(u, v);
  });
}
const tau = Math.PI * 2;
export function sphere(r: number) {
  const g = new Surface();
  return g.patch(economical ? 12 : 20, economical ? 8 : 14, (u, v) => {
    const angle = tau * u,
      elevation = v * Math.PI;
    const x = Math.cos(angle) * Math.sin(elevation),
      y = Math.cos(elevation),
      z = Math.sin(angle) * Math.sin(elevation);
    g.positions.push(r * x, r * y, r * z);
    g.normals.push(x, y, z);
  });
}

export function cylinder(r: number, h: number) {
  const g = new Surface(),
    n = r < 0.025 ? 10 : economical ? 18 : 32;
  for (const side of [1, -1]) {
    const center = g.positions.length / 3;
    g.positions.push(0, (side * h) / 2, 0);
    g.normals.push(0, side, 0);
    for (let i = 0; i <= n; i++) {
      const a = (-side * i * tau) / n;
      g.positions.push(r * Math.cos(a), (side * h) / 2, r * Math.sin(a));
      g.normals.push(0, side, 0);
      if (i) g.indices.push(center, center + i, center + i + 1);
    }
  }
  return g.patch(n, 1, (u, v) => {
    const x = Math.cos(u * tau),
      z = Math.sin(u * tau);
    g.positions.push(r * x, (0.5 - v) * h, r * z);
    g.normals.push(x, 0, z);
  });
}

export function torus(r: number, tube: number, arc: number) {
  const g = new Surface();
  return g.patch(economical ? 24 : 40, economical ? 6 : 8, (u, v) => {
    const x = Math.cos(arc * u),
      y = Math.sin(arc * u),
      a = Math.cos(v * tau),
      b = Math.sin(v * tau);
    g.positions.push((r + tube * a) * x, (r + tube * a) * y, tube * b);
    g.normals.push(x * a, y * a, b);
  });
}

export function roundBox(dims: number[], radius: number) {
  const g = new Surface(),
    r = Math.min(radius, ...dims.map((x) => x * 0.5));
  const half = dims.map((x) => x * 0.5 - r),
    steps = economical ? (r > 0.07 ? 2 : 1) : r > 0.04 ? 3 : 2,
    n = 2 * steps + 1;
  function edge(i: number) {
    return i <= steps ? i / steps - 1 : (i - steps - 1) / steps;
  }
  for (let axis = 0; axis < 3; axis++)
    for (const sign of [1, -1]) {
      const a = (axis + 1) % 3,
        b = (axis + 2) % 3;
      const normal = [0, 0, 0],
        dir = [0, 0, 0];
      g.patch(n, n, (_u, _v, i, j) => {
        normal[axis] = sign;
        normal[a] = sign * edge(i);
        normal[b] = edge(j);
        dir[axis] = sign;
        dir[a] = i <= steps ? -sign : sign;
        dir[b] = j <= steps ? -1 : 1;
        const len = Math.hypot(...normal);
        for (let k = 0; k < 3; k++) {
          const unit = normal[k] / len;
          g.positions.push(dir[k] * half[k] + unit * r);
          g.normals.push(unit);
        }
      });
    }
  return g;
}
