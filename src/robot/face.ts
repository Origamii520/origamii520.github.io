import { MeshBasicMaterial, PlaneGeometry, type Group } from "three";
import { canvasMap, part } from "./forms";

// The pixels sit just inside the curved visor. Only update the display texture
// when an expression or a visible pixel actually changes.
export function display(head: Group) {
  const { ctx, texture } = canvasMap(512, 304);
  const plane = new PlaneGeometry(0.84, 0.49, 20, 12);
  const pos = plane.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getX(i),
      y = pos.getY(i);
    pos.setXYZ(i, -0.548 + 0.19 * z * z + 0.29 * y * y, y, z);
  }
  const ink = new MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  part(head, plane, ink, 0, 0, 0);
  let previous = "";
  return (lookX: number, lookY: number, blink: number, smile: boolean) => {
    const x = Math.round(lookX * 31),
      y = Math.round(-lookY * 24);
    const h = Math.round(105 * (1 - blink)) + 8;
    const key = [x, y, h, smile].join();
    if (key === previous) return;
    previous = key;
    ctx.clearRect(0, 0, 512, 304);
    ctx.lineCap = "round";
    ctx.shadowColor = "#009dff";
    const color = ctx.createLinearGradient(0, 98, 0, 211);
    color.addColorStop(0, "#e2feff");
    color.addColorStop(0.45, "#72f8ff");
    color.addColorStop(1, "#11beff");
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    for (const side of [-1, 1]) {
      const cx = 256 + side * 122 + x,
        cy = 145 + y;
      ctx.beginPath();
      if (smile) {
        ctx.lineWidth = 22;
        ctx.moveTo(cx - 38, cy + 10);
        ctx.quadraticCurveTo(cx, cy - 51, cx + 38, cy + 10);
      } else {
        ctx.roundRect(cx - 28, cy - h / 2, 56, h, Math.min(28, h / 2));
      }
      for (const blur of [44, 12, 0]) {
        ctx.shadowBlur = blur;
        if (smile) ctx.stroke();
        else ctx.fill();
      }
    }
    texture.needsUpdate = true;
  };
}
