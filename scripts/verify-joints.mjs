import assert from "node:assert/strict";
import { build } from "esbuild";

// Exercise the production rig with the real part origins and transforms.
// Run in a blank browser page because the model also draws canvas textures.
export async function verifyJoints(browser) {
  const bundle = await build({
    stdin: {
      contents: `
      export { makeRobot } from "./src/robot/model";
      export { pose } from "./src/robot/pose";
      export { still } from "./src/robot/frame";
      export { Vec3 } from "./src/robot/math";
    `,
      resolveDir: process.cwd(),
    },
    format: "iife",
    globalName: "Rig",
    bundle: true,
    write: false,
  });
  const page = await browser.newPage();
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const stats = await page.evaluate(() => {
    const { makeRobot, pose, still, Vec3 } = window.Rig;
    const robot = makeRobot();
    const upperAxis = new Vec3(),
      lowerAxis = new Vec3(),
      palm = new Vec3(),
      hinge = new Vec3();
    const angle = (u, v) =>
      (Math.acos(Math.max(-1, Math.min(1, u.dot(v)))) * 180) / Math.PI;
    const results = {
      poses: 0,
      minFlex: 180,
      maxFlex: 0,
      maxWrist: 0,
      maxLengthError: 0,
      minHinge: 1,
      minWristClearance: 1,
    };
    function check(frame) {
      pose(robot, { ...still, ...frame });
      results.poses++;
      for (const { s, upper, lower, base } of robot.arms) {
        upperAxis.subVectors(lower.position, upper.position);
        lowerAxis.subVectors(base.position, lower.position);
        results.maxLengthError = Math.max(
          results.maxLengthError,
          Math.abs(upperAxis.length() - 0.604),
          Math.abs(lowerAxis.length() - 0.569),
        );
        upperAxis.normalize();
        lowerAxis.normalize();
        upper.updateMatrix();
        lower.updateMatrix();
        base.updateMatrix();
        palm.set(base.matrix[4], base.matrix[5], base.matrix[6]).normalize();
        const flex = angle(upperAxis, lowerAxis);
        results.minFlex = Math.min(results.minFlex, flex);
        results.maxFlex = Math.max(results.maxFlex, flex);
        results.maxWrist = Math.max(results.maxWrist, angle(lowerAxis, palm));
        // Both joint pins must face the same direction and keep the
        // same sign of flexion, including when a target crosses the body.
        hinge.crossVectors(lowerAxis, upperAxis).normalize();
        for (const bone of [upper, lower]) {
          const m = bone.matrix;
          results.minHinge = Math.min(
            results.minHinge,
            hinge.x * m[0] + hinge.y * m[1] + hinge.z * m[2],
          );
        }
        results.minWristClearance = Math.min(
          results.minWristClearance,
          s * base.position.x,
        );
      }
    }
    for (const lift of [0, 0.5, 1]) {
      for (const bank of [-0.75, 0, 0.75]) {
        for (const action of ["wave", "heart", "bow"]) {
          for (let i = 0; i <= 100; i++) {
            const progress = i / 100;
            check({ action, progress, lift, bank });
            check({
              action,
              progress,
              lift,
              bank,
              release: progress,
              right: progress,
              rightAim: 1.13,
              gazeX: progress,
            });
          }
        }
        for (const side of [-1, 1]) {
          for (let i = 0; i <= 30; i++) {
            const elevation = (i / 30) * 2.34 - 1.21;
            for (let j = 0; j <= 12; j++) {
              const reach = j / 12;
              check({
                left: side < 0 ? reach : 0,
                right: side > 0 ? reach : 0,
                leftAim: elevation,
                rightAim: elevation,
                gazeX: side * reach,
                gazeY: elevation / 1.21,
                lift,
                bank,
              });
            }
          }
        }
      }
    }
    return results;
  });
  await page.close();
  const data = JSON.stringify(stats);
  assert.ok(stats.maxLengthError < 1e-5, data);
  assert.ok(stats.minFlex >= 15 && stats.maxFlex <= 110, data);
  assert.ok(stats.maxWrist < 28 && stats.minHinge > 0.9999, data);
  assert.ok(stats.minWristClearance > 0.2, data);
  console.log(
    "PASS ·",
    stats.poses,
    "poses, elbow",
    stats.minFlex.toFixed(1),
    "to",
    stats.maxFlex.toFixed(1),
    "degrees, wrist <",
    (stats.maxWrist + 0.05).toFixed(1),
    "degrees, consistent elbow hinge",
  );
}
