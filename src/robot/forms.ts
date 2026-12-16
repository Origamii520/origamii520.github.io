import { Joint } from "./math";
import {
  economical,
  Finish,
  Piece,
  Surface,
  plane,
  roundBox,
  cylinder,
  torus,
  type DynamicTexture,
} from "./surface";

type Point = [number, number, number];
type Ring = [
  x: number,
  height: number,
  width: number,
  lift?: number,
  shift?: number,
];

export function mount<T extends Joint>(
  parent: Joint,
  thing: T,
  x = 0,
  y = 0,
  z = 0,
) {
  thing.position.set(x, y, z);
  parent.add(thing);
  return thing;
}

export function node(parent: Joint, ...pos: Point) {
  return mount(parent, new Joint(), ...pos);
}

export function finish(color: number, roughness = 0.36, metalness = 0.09) {
  return new Finish({ color }, roughness, metalness);
}

export function part(
  parent: Joint,
  geometry: Surface,
  material: Finish,
  ...pos: Point
) {
  return mount(parent, new Piece(geometry, material), ...pos);
}

// Loft a shell along the local X axis. Elliptical sections and the optional
// centreline offset allow a continuous bevel around a tapered part.
export function shell(
  parent: Joint,
  material: Finish,
  rings: Ring[],
  power = 0.68,
  segments = 36,
) {
  if (economical) segments = Math.max(12, 4 * Math.round(segments * 0.16));
  const xyz: number[] = [],
    indices: number[] = [];
  const signedPower = (x: number) => Math.sign(x) * Math.abs(x) ** power;
  rings.forEach(([x, h, w, dy = 0, dz = 0], i) => {
    for (let j = 0; j < segments; j++) {
      const t = (j * Math.PI * 2) / segments;
      xyz.push(
        x,
        dy + signedPower(Math.cos(t)) * h,
        dz + signedPower(Math.sin(t)) * w,
      );
      if (i) {
        const a = (i - 1) * segments + j,
          b = (i - 1) * segments + ((j + 1) % segments);
        indices.push(a, b, a + segments, b, b + segments, a + segments);
      }
    }
  });
  const last = (rings.length - 1) * segments;
  for (let j = 1; j < segments - 1; j++)
    indices.push(0, j + 1, j, last, last + j, last + j + 1);
  const g = new Surface();
  g.positions = xyz;
  g.indices = indices;
  return part(parent, g.smooth(), material, 0, 0, 0);
}

export function box(
  parent: Joint,
  material: Finish,
  size: Point,
  radius: number,
  ...pos: Point
) {
  return part(parent, roundBox(size, radius), material, ...pos);
}

export function disc(
  parent: Joint,
  material: Finish,
  r: number,
  depth: number,
  ...pos: Point
) {
  const m = part(parent, cylinder(r, depth), material, ...pos);
  m.rotation.x = Math.PI / 2;
  return m;
}

export function ring(
  parent: Joint,
  material: Finish,
  r: number,
  tube: number,
  arc: number,
  ...pos: Point
) {
  return part(parent, torus(r, tube, arc), material, ...pos);
}

export function canvasMap(width: number, height: number) {
  const canvas =
    typeof document === "undefined"
      ? new OffscreenCanvas(width, height)
      : document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d") as
    CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  const texture: DynamicTexture = { source: canvas, needsUpdate: true };
  return { ctx, texture };
}

export function shadows() {
  const { ctx, texture } = canvasMap(128, 128);
  const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [stop, alpha] of [
    [0, 1],
    [0.19, 0.83],
    [0.45, 0.43],
    [0.7, 0.125],
    [1, 0],
  ]) {
    fade.addColorStop(stop, "rgba(255,255,255," + alpha + ")");
  }
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 128, 128);
  return (
    parent: Joint,
    width: number,
    depth: number,
    opacity: number,
    x = 0,
    z = 0,
  ) => {
    const m = part(
      parent,
      plane(width, depth),
      new Finish({
        map: texture,
        color: 0x162d5c,

        opacity,
      }),
      x,
      0.001,
      z,
    );
    m.rotation.x = -Math.PI / 2;
    return m;
  };
}
