import { Mat4 as Matrix4, Vec3 as Vector3, type Joint as Group } from "./math";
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
  a.pointDownAt(delta.subVectors(mid, origin).normalize());
  b.position.copy(mid);
  b.pointDownAt(delta.subVectors(end, mid).normalize());
}

const from = new Vector3(),
  to = new Vector3(),
  pole = new Vector3();
// Build a continuous elbow plane. The local X pin is shared by both
// bones, so flexion can only bend the forearm one way. No pole singularity.
const arm = new Vector3(),
  bend = new Vector3(),
  pin = new Vector3(),
  forearm = new Vector3(),
  tangent = new Vector3(),
  finger = new Vector3(),
  normal = new Vector3(),
  across = new Vector3();
const transform = new Matrix4();

export function pose(robot: ReturnType<typeof makeRobot>, frame: Frame) {
  const { root, hips, chest, head, eyes, arms, legs, stain, bounce } = robot;
  const {
    seconds: s,
    gazeX: x,
    gazeY: y,
    turn,
    lift,
    bank,
    release,
    dark,
    action,
    progress: t,
  } = frame;
  const motion = action ? hold(t, 0, 0.26, 0.71, 1) * (1 - ease(release)) : 0;
  const wave = action === "wave" ? motion : 0;
  const bow = action === "bow" ? motion : 0;
  const heart = action === "heart" ? motion : 0;
  const breath = sin(s * 1.96);
  robot.heart.visible = heart > 0.08;
  robot.heart.scale.setScalar(heart * (1 + 0.09 * sin(t * PI * 7)));
  // Bank at the waist, pull up the feet and keep the face legible at the
  // small scale. All targets interpolate to exactly the original standing rig.
  const sail = Math.abs(bank);
  const tilt = 0.07 * x + wave * 0.143 + 0.07 * heart + 0.066 * bank;
  const yaw = -0.21 + turn + (0.115 + 0.13 * lift) * x + 0.22 * bank;
  root.rotation.y = yaw;
  hips.position.set(
    0.033 + 0.02 * x,
    1.451 + 0.009 * breath - 0.091 * bow + (0.076 + 0.026 * breath) * lift,
    -0.094 * bow,
  );
  hips.rotation.z = -0.026 - 0.016 * breath - 0.1 * bank;
  hips.updateMatrix();
  chest.rotation.set(
    0.451 * bow + 0.085 * sail,
    0.104 * x - 0.034,
    0.039 + 0.019 * breath - 0.048 * wave - 0.12 * bank,
  );
  chest.updateMatrix();
  transform.multiplyMatrices(hips.matrix, chest.matrix);
  head.scale.setScalar(1 + 0.105 * lift);
  head.rotation.order = "YXZ";
  head.rotation.set(
    -0.032 - 0.237 * y + 0.053 * wave + 0.112 * bow,
    0.066 + 0.36 * x + 0.05 * heart + 0.022 * sin(s * 0.8),
    0.054 + tilt - 0.027 * breath,
  );
  const blink = (1 - lift) * hold(s % 4.3, 2.63, 2.72, 2.76, 2.892);
  eyes(x, y, blink, wave > 0.34 || heart > 0.55 || bow > 0.46);
  stain.material.setColor(dark ? 0x01040d : 0x2b4063);
  stain.material.opacity = (dark ? 0.87 : 0.35) * (1 - 0.77 * lift);
  bounce.material.setColor(dark ? 0x5289ec : 0x294774);
  bounce.material.opacity = (dark ? 0.35 : 0.135) * (1 - 0.45 * lift);
  for (const { origin, ankle, thigh, shin, boot, contact, ao } of legs) {
    const side = Math.sign(ankle.x);
    const rise = lift * (0.27 + side * 0.1) + 0.24 * sail;
    to.copy(ankle);
    to.y += rise;
    to.z -= lift * (0.15 + side * 0.17) + sail * 0.4;
    to.x -= bank * 0.32;
    boot.position.copy(to);
    boot.position.y -= ankle.y;
    boot.rotation.x = 0.5 * rise;
    contact.material.opacity = 0.79 * (1 - lift);
    ao.material.opacity = 0.26 * (1 - lift);
    from.copy(origin).applyMatrix4(hips.matrix);
    solve(thigh, shin, from, to, pole.set(ankle.x * 0.28, 0, 1), 0.627, 0.644);
    contact.material.setColor(dark ? 0x000109 : 0x122243);
    ao.material.setColor(dark ? 0x000114 : 0x203962);
  }

  for (const { s: side, base, upper, lower, origin, fingers } of arms) {
    const right = side === 1;
    const swing = right ? 0 : sin(t * PI * 6) * wave;
    const point = (right ? frame.right : frame.left) * (1 - motion);
    const greet = right
      ? 0
      : (1 - clamp(frame.left + frame.right)) * (1 - motion) * (1 - lift) +
        wave;
    const loose = Math.max(0, 1 - greet - point - bow - heart);
    // Blend in joint space. Aiming and greeting never ask a wrist to
    // interpolate between opposite world-space vectors through the chest.
    const aim = right ? frame.rightAim : frame.leftAim;
    const raise =
      (0.155 + 0.16 * lift + 0.32 * sail) * loose +
      (1.34 + aim) * point +
      1.13 * greet +
      0.095 * bow +
      0.36 * heart +
      0.067 * swing;
    const forward =
      (-0.095 - 0.22 * sail + 0.018 * breath) * loose +
      0.09 * point +
      0.19 * greet +
      0.075 * bow +
      0.61 * heart;
    const swivel =
      0.08 * loose + 1.08 * point + 1.32 * greet - 0.22 * bow - 0.58 * heart;
    const flex =
      (0.42 + 0.09 * lift) * loose +
      0.29 * point +
      1.68 * greet +
      0.41 * bow +
      1.74 * heart +
      0.105 * swing;

    const a = sin(raise),
      b = cos(raise),
      c = cos(forward),
      d = sin(forward);
    arm.set(side * a * c, -b * c, d);
    bend.set(-side * a * d, b * d, c);
    bend.inPlane(bend, delta.set(side * b, a, 0), swivel);
    pin.crossVectors(bend, arm);
    forearm.inPlane(arm, bend, flex);
    tangent.crossVectors(forearm, pin);
    upper.position.copy(origin).applyMatrix4(transform);
    lower.position.copy(upper.position).addScaledVector(arm, 0.604);
    base.position.copy(lower.position).addScaledVector(forearm, 0.569);
    upper.setBasis(pin, delta.set(-arm.x, -arm.y, -arm.z), bend);
    lower.setBasis(pin, delta.set(-forearm.x, -forearm.y, -forearm.z), tangent);

    // Limit wrist flexion and lateral deviation independently. Palm roll
    // turns around the hand's long axis without changing its reach.
    const wrist =
      -0.18 * loose -
      0.08 * point +
      0.08 * greet +
      0.31 * swing -
      0.16 * bow +
      0.3 * heart;
    const deviation = -0.33 * heart;
    const roll = 0.15 * loose + 0.26 * point - 1.48 * heart;
    finger.inPlane(forearm, tangent, wrist);
    across.inPlane(tangent, forearm, -wrist);
    const palm = delta.set(-side * pin.x, -side * pin.y, -side * pin.z);
    normal.inPlane(palm, finger, -deviation);
    finger.inPlane(finger, palm, deviation);
    normal.inPlane(normal, across, roll);
    across.crossVectors(finger, normal);
    base.setBasis(across, finger, normal);
    fingers.forEach(({ link, tip }, i) => {
      const thumb = i === 4;
      const bend = thumb
        ? 0.33 + 0.47 * point
        : (0.33 + i * 0.073) * (1 - greet) * (1 - point) * (1 - heart) +
          (i === 0 ? 0.013 : 1.2) * point +
          0.28 * heart;
      link.rotation.z = thumb
        ? side * (0.98 - 0.44 * point + 0.34 * heart)
        : -side * (i - 1.5) * (0.053 + 0.09 * greet);
      link.rotation.x = bend;
      tip.rotation.x = thumb ? 0.32 : bend * 0.96 + 0.47 * heart;
    });
  }
}
