import { Matrix4, Vector3, type Group } from "three";
import type { makeRobot } from "./model";

import type { Frame } from "./frame";
const { sin, cos, PI } = Math;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};
const hold = (
  t: number,
  start: number,
  up: number,
  down: number,
  end: number,
) => ease((t - start) / (up - start)) * (1 - ease((t - down) / (end - down)));
const down = new Vector3(0, -1, 0);
const axis = new Vector3(),
  mid = new Vector3(),
  delta = new Vector3();

// Two-bone inverse kinematics. Keep the elbow/knee on the side of a chosen
// bend vector, clamp the reach, and anchor the hand or sole at the end.
function solve(
  a: Group,
  b: Group,
  origin: Vector3,
  end: Vector3,
  pole: Vector3,
  lenA: number,
  lenB: number,
) {
  axis.subVectors(end, origin);
  const d = Math.min(
    lenA + lenB - 0.001,
    Math.max(Math.abs(lenA - lenB) + 0.001, axis.length()),
  );
  axis.normalize();
  const along = (lenA ** 2 - lenB ** 2 + d * d) / (2 * d);
  const bend = Math.sqrt(Math.max(0, lenA ** 2 - along ** 2));
  pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  mid.copy(origin).addScaledVector(axis, along).addScaledVector(pole, bend);
  end.copy(origin).addScaledVector(axis, d);
  a.position.copy(origin);
  a.quaternion.setFromUnitVectors(
    down,
    delta.subVectors(mid, origin).normalize(),
  );
  b.position.copy(mid);
  b.quaternion.setFromUnitVectors(down, delta.subVectors(end, mid).normalize());
}

const from = new Vector3(),
  to = new Vector3(),
  other = new Vector3(),
  pole = new Vector3();
const finger = new Vector3(),
  normal = new Vector3(),
  across = new Vector3(),
  basis = new Matrix4();
const transform = new Matrix4();

export function pose(robot: ReturnType<typeof makeRobot>, frame: Frame) {
  const { root, hips, chest, head, eyes, arms, legs, stain, bounce } = robot;
  const {
    seconds: s,
    gazeX: x,
    gazeY: y,
    turn,
    dark,
    action,
    progress: t,
  } = frame;
  const motion = hold(t, 0, 0.26, 0.71, 1);
  const wave = action === "wave" ? motion : 0;
  const bow = action === "bow" ? motion : 0;
  const heart = action === "heart" ? motion : 0;
  const swing = sin(t * PI * 6) * wave,
    breath = sin(s * 1.96);
  robot.heart.visible = heart > 0.08;
  robot.heart.scale.setScalar(heart * (1 + 0.09 * sin(t * PI * 7)));
  const tilt = 0.07 * x + wave * 0.143 + 0.07 * heart;
  const yaw = -0.21 + turn + 0.115 * x;
  root.rotation.y = yaw;
  hips.position.set(
    0.033 + 0.02 * x,
    1.451 + 0.009 * breath - 0.091 * bow,
    -0.094 * bow,
  );
  hips.rotation.z = -0.026 - 0.016 * breath;
  hips.updateMatrix();
  chest.rotation.set(
    0.451 * bow,
    0.104 * x - 0.034,
    0.039 + 0.019 * breath - 0.048 * wave,
  );
  chest.updateMatrix();
  transform.multiplyMatrices(hips.matrix, chest.matrix);
  head.rotation.order = "YXZ";
  head.rotation.set(
    -0.032 - 0.237 * y + 0.053 * wave + 0.112 * bow,
    0.066 + 0.36 * x + 0.05 * heart + 0.022 * sin(s * 0.8),
    0.054 + tilt - 0.027 * breath,
  );
  const blink = hold(s % 4.3, 2.63, 2.72, 2.76, 2.892);
  eyes(x, y, blink, wave > 0.34 || heart > 0.55 || bow > 0.46);
  stain.material.color.set(dark ? 0x01040d : 0x2b4063);
  stain.material.opacity = dark ? 0.87 : 0.35;
  bounce.material.color.set(dark ? 0x5289ec : 0x294774);
  bounce.material.opacity = dark ? 0.35 : 0.135;
  for (const { origin, ankle, thigh, shin, contact, ao } of legs) {
    from.copy(origin).applyMatrix4(hips.matrix);
    solve(
      thigh,
      shin,
      from,
      to.copy(ankle),
      pole.set(ankle.x * 0.28, 0, 1),
      0.627,
      0.644,
    );
    contact.material.color.set(dark ? 0x000109 : 0x122243);
    ao.material.color.set(dark ? 0x000114 : 0x203962);
  }

  for (const { s: side, base, upper, lower, origin, fingers } of arms) {
    const right = side === 1;
    const point = (right ? frame.right : frame.left) * (1 - motion);
    const restWave = right ? 0 : (1 - frame.right) * (1 - motion) + wave;
    from.copy(origin).applyMatrix4(transform);
    to.set(side * 0.909, 1.298, 0.204 + 0.032 * breath);
    let pitch = -1.618;
    normal.set(-side, 0, 0.245);
    if (!right) {
      to.lerp(
        other.set(
          -1.394 + 0.113 * swing,
          2.697 + 0.116 * wave + 0.024 * breath,
          0.314,
        ),
        restWave,
      );
      pitch += (2.967 + 0.503 * swing) * restWave;
      normal.lerp(other.set(0.09, 0.017, 1), restWave);
    }
    to.lerp(other.set(side * 0.638, 1.31, 0.453), bow);
    to.lerp(other.set(side * 0.383, 2.142, 0.78), heart);
    pitch += (2.28 - pitch) * heart;
    let depth = 0.18;
    normal.lerp(other.set(0, 0.14, 1), heart);
    // Transform the screen-space goal into the robot's horizontal frame.
    if (point > 0.001) {
      const dx = frame.pointX - from.x * cos(yaw) - from.z * sin(yaw);
      const dy = frame.pointY - from.y;
      const radius = Math.max(0.36, Math.hypot(dx, dy));
      const length = Math.min(Math.max(radius - 0.5, 0.35), 1.16);
      const reach = (dx / radius) * length;
      const forward = 0.42 + 0.365 * (1 - clamp(radius / 1.5));
      to.lerp(
        other.set(
          from.x + reach * cos(yaw) - forward * sin(yaw),
          from.y + (dy / radius) * length,
          from.z + reach * sin(yaw) + forward * cos(yaw),
        ),
        point,
      );
      const desired = Math.atan2(dy, Math.max(0.09, side * dx));
      pitch += (desired - pitch) * point;
      depth += point * 0.66 * (1 - clamp(radius / 1.42));
      normal.lerp(other.set(-sin(yaw), 0.02, cos(yaw)), point);
    }
    pole.set(side * (0.8 + 0.33 * heart), -1, -0.327);
    solve(upper, lower, from, to, pole, 0.604, 0.569);
    base.position.copy(to);
    // Interpolate the angle rather than a mix of opposing vectors, so a
    // sweep from above to below never flips the wrist through zero.
    finger.set(side * cos(pitch), sin(pitch), depth);
    finger.applyAxisAngle(down, yaw * point).normalize();
    across.crossVectors(finger, normal).normalize();
    normal.crossVectors(across, finger);
    base.quaternion.setFromRotationMatrix(
      basis.makeBasis(across, finger, normal),
    );
    fingers.forEach(({ link, tip }, i) => {
      const thumb = i === 4;
      const bend = thumb
        ? 0.33 + 0.47 * point
        : (0.33 + i * 0.073) * (1 - restWave) * (1 - point) * (1 - heart) +
          (i === 0 ? 0.013 : 1.2) * point +
          0.28 * heart;
      link.rotation.z = thumb
        ? side * (0.98 - 0.44 * point + 0.34 * heart)
        : -side * (i - 1.5) * (0.053 + 0.09 * restWave);
      link.rotation.x = bend;
      tip.rotation.x = thumb ? 0.32 : bend * 0.96 + 0.47 * heart;
    });
  }
}
