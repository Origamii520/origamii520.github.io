import { makeRobot } from "./model";
import { pose } from "./pose";
import { Joint, Mat4, Vec3 } from "./math";
import { detailMode, Piece, type DynamicTexture } from "./surface";
import {
  bodyVertex,
  depthFragment,
  enamelFragment,
  decalVertex,
  decalFragment,
} from "./lighting";
import type { Frame } from "./frame";

const red = (n: number) => (n >> 16) / 255,
  green = (n: number) => ((n >> 8) & 255) / 255,
  blue = (n: number) => (n & 255) / 255;

// Bake each fixed transform into its parent's coordinates once. The animation
// then uploads only a small matrix palette, not the surfaces of individual parts.
function assemble(root: Joint) {
  const joints: Joint[] = [],
    parents: Joint[] = [],
    decals: Piece[] = [];
  const vertices: number[] = [],
    indices: number[] = [],
    p = new Vec3(),
    n = new Vec3();
  const visit = (node: Joint, parent: Joint) => {
    if (node instanceof Piece) {
      const { geometry: g, material: m } = node;
      if (m.map) {
        decals.push(node);
      } else {
        const joint = joints.indexOf(parent);
        node.updateMatrix();
        const base = vertices.length / 12;
        for (let i = 0; i < g.positions.length; i += 3) {
          p.set(
            g.positions[i],
            g.positions[i + 1],
            g.positions[i + 2],
          ).applyMatrix4(node.matrix);
          n.set(g.normals[i], g.normals[i + 1], g.normals[i + 2]).applyMatrix4(
            node.matrix,
            0,
          );
          vertices.push(
            p.x,
            p.y,
            p.z,
            joint,
            n.x,
            n.y,
            n.z,
            red(m.color),
            green(m.color),
            blue(m.color),
            m.roughness,
            m.metalness,
          );
        }
        for (const index of g.indices) indices.push(base + index);
        return;
      }
    }
    joints.push(node);
    parents.push(parent);
    for (const child of node.children) visit(child, node);
    node.children.length = 0;
  };
  visit(root, new Joint());
  const transforms = new Float32Array(joints.length * 16);
  return {
    vertices,
    indices,
    decals,
    transforms,
    update() {
      for (let k = 0; k < joints.length; k++) {
        const node = joints[k];
        node.updateMatrix();
        node.world.multiplyMatrices(parents[k].world, node.matrix);
        transforms.set(node.world, k * 16);
      }
    },
  };
}

export function createStage(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  gl: WebGL2RenderingContext,
) {
  const release: (() => void)[] = [];
  function program(v: string, f: string) {
    const p = gl.createProgram()!;
    const attach = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
      return s;
    };
    const vs = attach(gl.VERTEX_SHADER, v),
      fs = attach(gl.FRAGMENT_SHADER, f);
    gl.linkProgram(p);
    release.push(() => gl.deleteProgram(p));
    return {
      p,
      done() {
        if (!gl.getProgramParameter(p, gl.LINK_STATUS))
          throw Error(
            [
              gl.getProgramInfoLog(p),
              gl.getShaderInfoLog(vs),
              gl.getShaderInfoLog(fs),
            ].join(" "),
          );
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      },
      loc: (key: string) => gl.getUniformLocation(p, key),
    };
  }
  function mesh(data: number[], indices: number[], channels: number[]) {
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const buffer = (target: number, array: Uint32Array | Float32Array) => {
      const b = gl.createBuffer()!;
      gl.bindBuffer(target, b);
      gl.bufferData(target, array, gl.STATIC_DRAW);
      release.push(() => gl.deleteBuffer(b));
    };
    buffer(gl.ARRAY_BUFFER, new Float32Array(data));
    buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(indices));
    const stride = 4 * channels.reduce((a, b) => a + b, 0);
    let offset = 0;
    channels.forEach((size, index) => {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, size, gl.FLOAT, false, stride, offset);
      offset += size * 4;
    });
    gl.bindVertexArray(null);
    release.push(() => gl.deleteVertexArray(vao));
    const count = indices.length;
    return () => {
      gl.bindVertexArray(vao);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    };
  }
  function texture() {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
    for (const name of [gl.TEXTURE_MAG_FILTER, gl.TEXTURE_MIN_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, name, gl.LINEAR);
    release.push(() => gl.deleteTexture(t));
    return t;
  }
  const compact =
    gl.getParameter(gl.MAX_TEXTURE_SIZE) <= 8192 ||
    navigator.hardwareConcurrency <= 4;
  detailMode(compact);
  const robot = makeRobot();
  const batch = assemble(robot.root);
  const joints = batch.transforms.length / 16;
  const depth = program(bodyVertex(joints, true), depthFragment);
  const colour = program(bodyVertex(joints), enamelFragment(compact));
  const label = program(decalVertex, decalFragment);
  const drawBody = mesh(batch.vertices, batch.indices, [3, 1, 3, 3, 2]);
  batch.vertices.length = batch.indices.length = 0;
  const maps = new Map<DynamicTexture, WebGLTexture>();
  const labels = batch.decals.map((part) => {
    const { positions, indices, uv } = part.geometry;
    const source = part.material.map!;
    const t = maps.get(source) ?? texture();
    maps.set(source, t);
    const data: number[] = [];
    for (let i = 0; i < positions.length / 3; i++)
      data.push(
        positions[3 * i],
        positions[3 * i + 1],
        positions[3 * i + 2],
        uv[2 * i],
        uv[2 * i + 1],
      );
    return { part, t, source, draw: mesh(data, indices, [3, 2]) };
  });
  const size = compact ? 320 : 512;
  const shadow = texture();
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.DEPTH_COMPONENT24,
    size,
    size,
    0,
    gl.DEPTH_COMPONENT,
    gl.UNSIGNED_INT,
    null,
  );
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_COMPARE_MODE,
    gl.COMPARE_REF_TO_TEXTURE,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const target = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.DEPTH_ATTACHMENT,
    gl.TEXTURE_2D,
    shadow,
    0,
  );
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  release.push(() => gl.deleteFramebuffer(target));
  const camera = new Mat4().lookAt(
    new Vec3(0, 3.46, 13.6),
    new Vec3(0, 1.977, 0),
  );
  const sun = new Mat4().lookAt(new Vec3(-3.8, 8.5, 4.6), new Vec3(0, 2, 0));
  const lightBox = new Mat4();
  lightBox[0] = lightBox[5] = 1 / 2.58;
  lightBox[10] = -1 / 6;
  lightBox[14] = -1.5;
  const light = new Mat4().multiplyMatrices(lightBox, sun);
  const view = new Mat4(),
    projection = new Mat4();
  projection[10] = -28.1 / 27.9;
  projection[11] = -1;
  projection[14] = -5.6 / 27.9;
  projection[15] = 0;
  for (const shader of [depth, colour, label]) shader.done();
  const palette = (shader: ReturnType<typeof program>, vp: Mat4) => {
    gl.useProgram(shader.p);
    gl.uniformMatrix4fv(shader.loc("view"), false, vp);
    const palette = shader.loc("world[0]");
    return () => {
      gl.useProgram(shader.p);
      gl.uniformMatrix4fv(palette, false, batch.transforms);
    };
  };
  const depthPass = palette(depth, light),
    colourPass = palette(colour, view);
  gl.uniformMatrix4fv(colour.loc("light"), false, light);
  gl.uniform1i(colour.loc("shadow"), 0);
  const night = colour.loc("night"),
    tint = label.loc("tint"),
    model = label.loc("model");
  gl.useProgram(label.p);
  gl.uniform1i(label.loc("image"), 0);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.blendFuncSeparate(
    gl.SRC_ALPHA,
    gl.ONE_MINUS_SRC_ALPHA,
    gl.ONE,
    gl.ONE_MINUS_SRC_ALPHA,
  );
  return {
    resize(w: number, h: number, scale: number) {
      const aspect = w / h;
      projection[5] =
        1 / Math.tan((20.3 * Math.max(1, 1.24 / aspect) * Math.PI) / 360);
      projection[0] = projection[5] / aspect;
      view.multiplyMatrices(projection, camera);
      for (const s of [colour, label]) {
        gl.useProgram(s.p);
        gl.uniformMatrix4fv(s.loc("view"), false, view);
      }
      if (compact) scale = Math.min(scale, 770 / w);
      const width = Math.round(w * scale),
        height = Math.round(h * scale);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
    },
    draw(frame: Frame) {
      pose(robot, frame);
      batch.update();
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, size, size);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.BLEND);
      depthPass();
      drawBody();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, shadow);
      colourPass();
      gl.uniform1f(night, frame.dark ? 1 : 0);
      drawBody();
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      gl.useProgram(label.p);
      for (const item of labels) {
        const { part, t, source } = item;
        if (!part.visible) continue;
        gl.bindTexture(gl.TEXTURE_2D, t);
        if (source.needsUpdate) {
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            source.source,
          );
          source.needsUpdate = false;
        }
        const { color, opacity } = part.material;
        gl.uniform4f(tint, red(color), green(color), blue(color), opacity);
        gl.uniformMatrix4fv(model, false, part.world);
        item.draw();
      }
      gl.depthMask(true);
      gl.bindVertexArray(null);
    },
    dispose() {
      for (const dispose of release) dispose();
    },
  };
}
