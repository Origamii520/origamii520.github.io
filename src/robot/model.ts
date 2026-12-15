import {
  Group,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  Vector3,
  type Material,
  type Object3D,
} from "three";
import {
  box,
  canvasMap,
  disc,
  finish,
  node,
  part,
  ring,
  shadows,
  shell,
} from "./forms";
import { display } from "./face";

const tau = Math.PI * 2;
function enamel() {
  return {
    white: finish(0xf6f9ff, 0.28, 0.13),
    pearl: finish(0xd3def1, 0.33, 0.31),
    alloy: finish(0x728499, 0.27, 0.69),
    rubber: finish(0x101522, 0.66, 0.09),
    charcoal: finish(0x273042, 0.38, 0.43),
    black: finish(0x0b1120, 0.23, 0.24),
    glass: finish(0x040a18, 0.219, 0.375),
    blue: finish(0x1648dd, 0.32, 0.22),
    led: new MeshBasicMaterial({ color: 0x3cdeff, toneMapped: false }),
  };
}
type Palette = ReturnType<typeof enamel>;

function vertical(
  base: Object3D,
  m: Material,
  rings: Parameters<typeof shell>[2],
  power = 0.83,
  segments = 36,
) {
  const mesh = shell(base, m, rings, power, segments);
  mesh.rotation.z = Math.PI / 2;
  return mesh;
}

function ball(base: Object3D, m: Material, r: number, x = 0, y = 0, z = 0) {
  return part(base, new SphereGeometry(r, 24, 16), m, x, y, z);
}

// A porcelain shell, separate gasket, curved glass and an emissive display.
// The display faces local −X, so it is mounted on a yawed inner frame.
function headAssembly(parent: Group, p: Palette) {
  const pivot = node(parent, 0, 1.291, 0.028);
  const head = node(pivot, 0, 0.336, 0.039);
  head.rotation.y = Math.PI / 2;
  head.scale.set(1.24, 1.31, 1.287);
  shell(
    head,
    p.white,
    [
      [-0.4, 0.31, 0.45],
      [-0.364, 0.372, 0.523],
      [-0.305, 0.408, 0.566],
      [-0.184, 0.438, 0.592],
      [-0.05, 0.445, 0.593],
      [0.08, 0.435, 0.573],
      [0.204, 0.4, 0.54],
      [0.294, 0.342, 0.482],
      [0.384, 0.236, 0.362],
      [0.426, 0.134, 0.237],
      [0.439, 0.045, 0.091],
    ],
    0.69,
    64,
  );
  shell(
    head,
    p.pearl,
    [
      [-0.42, 0.353, 0.49],
      [-0.389, 0.375, 0.529],
      [-0.343, 0.394, 0.543],
      [-0.315, 0.381, 0.539],
    ],
    0.66,
    56,
  );
  shell(
    head,
    p.black,
    [
      [-0.464, 0.332, 0.487],
      [-0.426, 0.367, 0.514],
      [-0.396, 0.368, 0.514],
      [-0.38, 0.353, 0.503],
    ],
    0.68,
    56,
  );
  shell(
    head,
    p.glass,
    [
      [-0.545, 0.014, 0.016],
      [-0.543, 0.081, 0.092],
      [-0.535, 0.167, 0.205],
      [-0.519, 0.238, 0.338],
      [-0.493, 0.293, 0.431],
      [-0.464, 0.335, 0.478],
      [-0.447, 0.345, 0.485],
      [-0.424, 0.338, 0.479],
    ],
    0.69,
    64,
  );
  const lens = node(head, -0.496, 0.285, 0);
  lens.rotation.y = -Math.PI / 2;
  disc(lens, p.black, 0.035, 0.024, 0, 0, 0);
  ring(lens, p.alloy, 0.026, 0.003, tau, 0, 0, 0.013);
  disc(lens, p.glass, 0.021, 0.015, 0, 0, 0.011);
  disc(lens, p.blue, 0.01, 0.01, 0, 0, 0.016);
  disc(lens, p.led, 0.004, 0.01, 0.003, 0.003, 0.018);
  for (const s of [-1, 1]) {
    const ear = node(head, 0.023, -0.023, s * 0.555);
    ear.rotation.y = s < 0 ? Math.PI : 0;
    disc(ear, p.rubber, 0.218, 0.079, 0, 0, 0.018);
    disc(ear, p.alloy, 0.207, 0.048, 0, 0, 0.051);
    disc(ear, p.white, 0.194, 0.048, 0, 0, 0.079);
    ring(ear, p.white, 0.174, 0.021, tau, 0, 0, 0.098);
    disc(ear, p.white, 0.176, 0.026, 0, 0, 0.103);
    ring(ear, p.blue, 0.137, 0.016, tau, 0, 0, 0.115);
    ring(ear, p.led, 0.136, 0.005, tau * 0.51, 0, 0, 0.131).rotation.z = -0.84;
    disc(ear, p.pearl, 0.112, 0.016, 0, 0, 0.115);
    for (let i = 0; i < 3; i++)
      disc(ear, p.charcoal, 0.011, 0.006, 0.035 * (i - 1), 0, 0.124);
    for (let i = 0; i < 3; i++)
      disc(
        head,
        p.alloy,
        0.009,
        0.012,
        -0.249 + i * 0.028,
        -0.081,
        s * (0.573 + i * 0.004),
      );
  }
  return { pivot, eyes: display(head) };
}

function torso(chest: Group, p: Palette) {
  vertical(chest, p.rubber, [
    [-0.18, 0.31, 0.25],
    [0.08, 0.358, 0.26],
    [0.42, 0.385, 0.266],
  ]);
  for (let i = 0; i < 3; i++) {
    const y = 0.087 * i;
    vertical(
      chest,
      i === 2 ? p.black : p.charcoal,
      [
        [y - 0.049, 0.326, 0.254],
        [y - 0.018, 0.357, 0.259],
        [y + 0.021, 0.367, 0.269],
        [y + 0.032, 0.35, 0.264],
      ],
      0.85,
    );
  }
  vertical(
    chest,
    p.black,
    [
      [0.124, 0.348, 0.241],
      [0.22, 0.421, 0.282],
      [0.59, 0.534, 0.314],
      [0.831, 0.533, 0.296],
      [0.92, 0.369, 0.236],
    ],
    0.72,
  );
  vertical(
    chest,
    p.pearl,
    [
      [0.17, 0.359, 0.25],
      [0.186, 0.397, 0.284],
      [0.215, 0.409, 0.289],
      [0.386, 0.438, 0.285],
    ],
    0.67,
  );
  vertical(
    chest,
    p.white,
    [
      [0.2, 0.365, 0.266],
      [0.22, 0.405, 0.297],
      [0.27, 0.424, 0.31],
      [0.52, 0.51, 0.348],
      [0.645, 0.554, 0.355],
      [0.76, 0.555, 0.339],
      [0.843, 0.5, 0.306],
      [0.945, 0.34, 0.248],
      [0.958, 0.27, 0.214],
    ],
    0.69,
  );
  const vents = node(chest, 0, 0.342, 0.323);
  for (let i = -2; i <= 2; i++)
    box(
      vents,
      p.alloy,
      [0.018, 0.057, 0.008],
      0.004,
      i * 0.043,
      0,
      0,
    ).rotation.z = -0.38;
  // Inlaid lettering is drawn once. It remains crisp at high pixel ratios.
  const { ctx, texture } = canvasMap(384, 160);
  ctx.fillStyle = "#111f39";
  ctx.font = "bold 142px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("XQ", 192, 130);
  const mark = new MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
  });
  part(chest, new PlaneGeometry(0.455, 0.188), mark, 0, 0.631, 0.356);
  box(chest, p.black, [0.214, 0.032, 0.021], 0.01, 0, 0.494, 0.347);
  box(chest, p.led, [0.173, 0.014, 0.014], 0.007, 0, 0.494, 0.358);
  for (const side of [-1, 1]) {
    const inset = node(chest, 0.428 * side, 0.59, 0.218);
    inset.rotation.y = side * 0.91;
    for (let j = 0; j < 3; j++)
      box(inset, p.pearl, [0.058, 0.013, 0.024], 0.006, 0, 0.027 * j, 0);
    disc(chest, p.rubber, 0.132, 0.164, 0.54 * side, 0.698, 0).rotation.y =
      Math.PI / 2;
  }
  vertical(chest, p.charcoal, [
    [0.916, 0.222, 0.202],
    [1, 0.251, 0.221],
    [1.19, 0.195, 0.191],
  ]);
  vertical(chest, p.blue, [
    [0.99, 0.253, 0.228],
    [1.037, 0.245, 0.217],
  ]);
  vertical(chest, p.black, [
    [1.033, 0.24, 0.213],
    [1.124, 0.241, 0.221],
    [1.26, 0.169, 0.162],
  ]);
  for (let j = 0; j < 6; j++)
    box(
      chest,
      p.charcoal,
      [0.22, 0.016, 0.022],
      0.007,
      0,
      0.743 - j * 0.04,
      -0.336,
    );
}

function hand(parent: Group, s: number, p: Palette) {
  const base = node(parent, 0, 0, 0);
  base.scale.setScalar(1.095);
  ball(base, p.black, 0.104);
  box(base, p.charcoal, [0.278, 0.242, 0.117], 0.053, 0, 0.146, 0);
  box(base, p.white, [0.28, 0.206, 0.095], 0.046, 0, 0.145, -0.037);
  box(base, p.rubber, [0.212, 0.141, 0.056], 0.028, 0, 0.149, 0.037);
  disc(base, p.alloy, 0.042, 0.009, 0, 0.146, 0.067);
  ring(base, p.led, 0.03, 0.006, tau, 0, 0.146, 0.073);
  const lengths = [0.19, 0.211, 0.194, 0.157, 0.148];
  const fingers = lengths.map((length, i) => {
    const thumb = i === 4;
    const baseX = thumb ? -0.126 * s : (i - 1.5) * s * 0.073;
    const link = node(base, baseX, thumb ? 0.108 : 0.237, thumb ? 0.03 : 0);
    const tip = node(link, 0, length * 0.55, 0);
    for (const [piece, len] of [
      [link, length * 0.56],
      [tip, length * 0.45],
    ] as const) {
      disc(piece, p.charcoal, 0.033, 0.053, 0, 0, 0).rotation.y = Math.PI / 2;
      box(piece, p.white, [0.064, len, 0.075], 0.029, 0, 0.54 * len, 0);
    }
    return { link, tip };
  });
  return { base, fingers };
}

function makeArm(parent: Group, s: number, p: Palette) {
  const origin = new Vector3(0.662 * s, 0.711, 0.012);
  const upper = node(parent, 0, 0, 0);
  const lower = node(parent, 0, 0, 0);
  ball(upper, p.charcoal, 0.208);
  vertical(
    upper,
    p.white,
    [
      [-0.191, 0.161, 0.162],
      [-0.141, 0.214, 0.212],
      [-0.045, 0.228, 0.232],
      [0.058, 0.226, 0.226],
      [0.154, 0.186, 0.193],
      [0.193, 0.137, 0.14],
      [0.209, 0.072, 0.08],
    ],
    0.92,
  );
  const disk = node(upper, s * 0.219, 0, 0);
  disk.rotation.y = (s * Math.PI) / 2;
  disc(disk, p.rubber, 0.133, 0.021, 0, 0, 0);
  disc(disk, p.alloy, 0.115, 0.026, 0, 0, 0.012);
  ring(disk, p.white, 0.101, 0.015, tau, 0, 0, 0.022);
  disc(disk, p.pearl, 0.089, 0.012, 0, 0, 0.026);
  ring(disk, p.blue, 0.064, 0.006, tau, 0, 0, 0.035);
  vertical(upper, p.black, [
    [-0.56, 0.116, 0.118],
    [-0.115, 0.151, 0.15],
  ]);
  vertical(
    upper,
    p.white,
    [
      [-0.487, 0.127, 0.127],
      [-0.469, 0.147, 0.145],
      [-0.251, 0.174, 0.165],
      [-0.209, 0.158, 0.16],
    ],
    0.86,
  );
  ball(lower, p.charcoal, 0.144);
  vertical(lower, p.black, [
    [-0.57, 0.101, 0.097],
    [-0.032, 0.12, 0.12],
  ]);
  vertical(
    lower,
    p.white,
    [
      [-0.497, 0.114, 0.113],
      [-0.47, 0.131, 0.136],
      [-0.27, 0.165, 0.168],
      [-0.161, 0.157, 0.156],
      [-0.118, 0.13, 0.134],
    ],
    0.83,
  );
  vertical(
    lower,
    p.blue,
    [
      [-0.439, 0.137, 0.14],
      [-0.406, 0.143, 0.148],
    ],
    0.84,
  );
  vertical(lower, p.alloy, [
    [-0.538, 0.109, 0.111],
    [-0.507, 0.117, 0.118],
  ]);
  return { s, upper, lower, origin, ...hand(parent, s, p) };
}

function makeLeg(
  parent: Group,
  s: number,
  p: Palette,
  shadow: ReturnType<typeof shadows>,
) {
  const origin = new Vector3(0.249 * s, 0, 0);
  const ankle = new Vector3(s * 0.39, 0.217, s === 1 ? -0.102 : 0.132);
  const thigh = node(parent, 0, 0, 0);
  const shin = node(parent, 0, 0, 0);
  ball(thigh, p.charcoal, 0.174);
  vertical(thigh, p.black, [
    [-0.643, 0.127, 0.133],
    [-0.07, 0.167, 0.168],
  ]);
  vertical(
    thigh,
    p.white,
    [
      [-0.528, 0.129, 0.157],
      [-0.48, 0.173, 0.182],
      [-0.221, 0.213, 0.213],
      [-0.166, 0.211, 0.212],
      [-0.113, 0.186, 0.192],
    ],
    0.88,
  );
  ball(shin, p.rubber, 0.165);
  box(shin, p.pearl, [0.25, 0.205, 0.109], 0.048, 0, -0.019, 0.13);
  const joint = node(shin, s * 0.147, 0, 0);
  joint.rotation.y = (s * Math.PI) / 2;
  disc(joint, p.alloy, 0.121, 0.043, 0, 0, 0);
  disc(joint, p.charcoal, 0.099, 0.023, 0, 0, 0.027);
  ring(joint, p.blue, 0.079, 0.0065, tau, 0, 0, 0.039);
  vertical(shin, p.black, [
    [-0.66, 0.107, 0.114],
    [-0.05, 0.131, 0.13],
  ]);
  vertical(
    shin,
    p.white,
    [
      [-0.566, 0.13, 0.136],
      [-0.528, 0.155, 0.158],
      [-0.309, 0.189, 0.206],
      [-0.172, 0.187, 0.204],
      [-0.131, 0.148, 0.16],
    ],
    0.75,
  );
  vertical(
    shin,
    p.pearl,
    [
      [-0.579, 0.14, 0.14],
      [-0.553, 0.146, 0.147],
    ],
    0.77,
  );
  box(shin, p.charcoal, [0.035, 0.183, 0.039], 0.016, 0, -0.27, 0.196);
  box(shin, p.led, [0.013, 0.113, 0.023], 0.006, 0, -0.266, 0.211);
  const boot = node(parent, ankle.x, 0, ankle.z);
  boot.rotation.y = s * 0.166;
  ball(boot, p.charcoal, 0.143, 0, 0.212, 0);
  vertical(
    boot,
    p.rubber,
    [
      [0, 0.182, 0.286, 0, 0.069],
      [0.02, 0.208, 0.313, 0, 0.068],
      [0.084, 0.218, 0.324, 0, 0.07],
      [0.101, 0.199, 0.3, 0, 0.07],
    ],
    0.58,
  );
  vertical(
    boot,
    p.white,
    [
      [0.084, 0.202, 0.321, 0, 0.067],
      [0.122, 0.222, 0.328, 0, 0.073],
      [0.172, 0.216, 0.31, 0, 0.079],
      [0.204, 0.195, 0.287, 0, 0.063],
      [0.231, 0.182, 0.233, 0, 0.017],
      [0.262, 0.158, 0.167],
    ],
    0.62,
  );
  box(boot, p.charcoal, [0.148, 0.027, 0.027], 0.01, 0, 0.128, 0.397);
  const contact = shadow(boot, 1.05, 1.47, 0.79, 0, 0.08);
  const ao = shadow(boot, 1.71, 1.8, 0.26, 0, 0.078);
  return { origin, ankle, thigh, shin, contact, ao };
}

export function makeRobot() {
  const root = new Group(),
    p = enamel(),
    shadow = shadows();
  const hips = node(root, 0, 1.46, 0);
  vertical(
    hips,
    p.charcoal,
    [
      [-0.1, 0.295, 0.234],
      [0.07, 0.428, 0.26],
      [0.195, 0.377, 0.274],
    ],
    0.83,
  );
  vertical(
    hips,
    p.white,
    [
      [0.012, 0.363, 0.258],
      [0.068, 0.462, 0.29],
      [0.16, 0.451, 0.299],
      [0.197, 0.387, 0.282],
    ],
    0.76,
  );
  const chest = node(hips, 0, 0.18, 0);
  torso(chest, p);
  const { pivot: head, eyes } = headAssembly(chest, p);
  const { ctx, texture } = canvasMap(128, 128);
  ctx.beginPath();
  ctx.moveTo(64, 109);
  ctx.bezierCurveTo(-32, 42, 33, 1, 64, 39);
  ctx.bezierCurveTo(95, 1, 160, 42, 64, 109);
  ctx.fillStyle = "#ff6890";
  ctx.shadowColor = "#ff7299";
  ctx.shadowBlur = 16;
  ctx.fill();
  ctx.shadowBlur = 8;
  ctx.fill();
  ctx.strokeStyle = "#fff1f7";
  ctx.lineWidth = 4;
  ctx.stroke();
  const heart = part(
    root,
    new PlaneGeometry(0.386, 0.386),
    new MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
    0,
    2.292,
    1.04,
  );
  const legs = [-1, 1].map((s) => makeLeg(root, s, p, shadow));
  const arms = [-1, 1].map((s) => makeArm(root, s, p));
  const stain = shadow(root, 3.41, 2.3, 0.34, 0.17, 0.015);
  const bounce = shadow(root, 4.62, 2.79, 0.1, 0.13, 0.04);
  return { root, chest, hips, head, eyes, arms, legs, stain, bounce, heart };
}
