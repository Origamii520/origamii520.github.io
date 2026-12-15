import {
  ACESFilmicToneMapping,
  PCFShadowMap,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  WebGLRenderer,
  type Material,
  type Texture,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { makeRobot } from "./model";
import { pose } from "./pose";
import type { Frame } from "./frame";

export function createStage(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  context: WebGL2RenderingContext,
) {
  const renderer = new WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const camera = new PerspectiveCamera(20, 1, 0.1, 28);
  camera.position.set(0, 3.46, 13.6);
  camera.lookAt(0, 1.977, 0);
  const scene = new Scene();
  const lighting = new RoomEnvironment();
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(lighting, 0.045, 0.1, 100, { size: 64 });
  scene.environment = env.texture;
  lighting.dispose();
  pmrem.dispose();
  const sun = new DirectionalLight(0xfff5e8, 2.25);
  sun.position.set(-3.8, 8.5, 4.6);
  sun.target.position.set(0, 2, 0);
  scene.add(sun.target);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    near: 3,
    far: 15,
    left: -2.4,
    right: 2.4,
    top: 2.4,
    bottom: -2.4,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.radius = 3.6;
  sun.shadow.normalBias = 0.015;
  sun.shadow.bias = -0.0007;
  sun.shadow.intensity = 0.85;
  const edge = new DirectionalLight(0xc6deff, 2.23);
  edge.position.set(1.4, 3, -5.5);
  const sky = new HemisphereLight(0xe2edff, 0x97bee7, 0.53);
  const robot = makeRobot();
  robot.root.traverse((obj) => {
    if (obj instanceof Mesh && obj.material.isMeshStandardMaterial) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  scene.add(sun, edge, sky, robot.root);

  let prevTheme: boolean | undefined;
  return {
    resize(width: number, height: number, ratio: number) {
      camera.aspect = width / height;
      camera.fov = 20.3 * Math.max(1, 1.24 / camera.aspect);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
    },
    draw(frame: Frame) {
      const { dark } = frame;
      if (prevTheme !== dark) {
        prevTheme = dark;
        scene.environmentIntensity = dark ? 0.27 : 0.49;
        sun.color.set(dark ? 0xc4dfff : 0xfff7ed);
        sun.intensity = dark ? 1 : 1.87;
        edge.color.set(dark ? 0x6ebaff : 0xcddfff);
        edge.intensity = dark ? 3.46 : 2.08;
        sky.intensity = dark ? 0.164 : 0.32;
      }
      pose(robot, frame);
      renderer.render(scene, camera);
    },
    dispose() {
      const materials = new Set<Material & { map?: Texture }>();
      scene.traverse((obj) => {
        if (obj instanceof Mesh) {
          obj.geometry.dispose();
          materials.add(obj.material);
        }
      });
      for (const material of materials) {
        material.map?.dispose();
        material.dispose();
      }
      sun.shadow.dispose();
      env.dispose();
      renderer.dispose();
    },
  };
}
