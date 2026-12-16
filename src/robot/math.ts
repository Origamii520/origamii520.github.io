// Local rigid transforms for XQ. Matrices are column-major, as in WebGL.
export class Vec3 {
  constructor(
    public x = 0,
    public y = 0,
    public z = 0,
  ) {}
  set(x: number, y: number, z: number) {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }
  setScalar(s: number) {
    return this.set(s, s, s);
  }
  copy(v: Vec3) {
    return this.set(v.x, v.y, v.z);
  }
  subVectors(a: Vec3, b: Vec3) {
    return this.set(a.x - b.x, a.y - b.y, a.z - b.z);
  }
  dot(b: Vec3) {
    return this.x * b.x + this.y * b.y + this.z * b.z;
  }
  length() {
    return Math.sqrt(this.dot(this));
  }
  normalize() {
    const k = 1 / (this.length() || 1);
    return this.set(this.x * k, this.y * k, this.z * k);
  }
  addScaledVector(v: Vec3, k: number) {
    return this.set(this.x + k * v.x, this.y + k * v.y, this.z + k * v.z);
  }
  lerp(v: Vec3, k: number) {
    return this.set(
      this.x + (v.x - this.x) * k,
      this.y + (v.y - this.y) * k,
      this.z + (v.z - this.z) * k,
    );
  }
  crossVectors(a: Vec3, b: Vec3) {
    return this.set(
      a.y * b.z - a.z * b.y,
      a.z * b.x - a.x * b.z,
      a.x * b.y - a.y * b.x,
    );
  }
  applyMatrix4(m: Mat4, w = 1) {
    const { x, y, z } = this;
    return this.set(
      m[0] * x + m[4] * y + m[8] * z + m[12] * w,
      m[1] * x + m[5] * y + m[9] * z + m[13] * w,
      m[2] * x + m[6] * y + m[10] * z + m[14] * w,
    );
  }
  rotateY(angle: number) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    return this.set(c * this.x + s * this.z, this.y, c * this.z - s * this.x);
  }
}

export class Mat4 extends Float32Array {
  constructor() {
    super(16);
    this[0] = this[5] = this[10] = this[15] = 1;
  }
  multiplyMatrices(a: Mat4, b: Mat4) {
    // The output is always separate from both inputs.
    for (let k = 0; k < 16; k += 4)
      for (let i = 0; i < 4; i++)
        this[i + k] =
          a[i] * b[k] +
          a[i + 4] * b[k + 1] +
          a[i + 8] * b[k + 2] +
          a[i + 12] * b[k + 3];
    return this;
  }
  makeBasis(x: Vec3, y: Vec3, z: Vec3) {
    this[0] = x.x;
    this[1] = x.y;
    this[2] = x.z;
    this[4] = y.x;
    this[5] = y.y;
    this[6] = y.z;
    this[8] = z.x;
    this[9] = z.y;
    this[10] = z.z;
    return this;
  }
  lookAt(eye: Vec3, target: Vec3) {
    const z = new Vec3().subVectors(eye, target).normalize();
    const x = new Vec3(z.z, 0, -z.x).normalize();
    const y = new Vec3().crossVectors(z, x);
    this[0] = x.x;
    this[4] = x.y;
    this[8] = x.z;
    this[12] = -x.dot(eye);
    this[1] = y.x;
    this[5] = y.y;
    this[9] = y.z;
    this[13] = -y.dot(eye);
    this[2] = z.x;
    this[6] = z.y;
    this[10] = z.z;
    this[14] = -z.dot(eye);
    return this;
  }
  fromAngles(r: Angles) {
    const a = Math.cos(r.x),
      b = Math.sin(r.x),
      c = Math.cos(r.y),
      d = Math.sin(r.y),
      e = Math.cos(r.z),
      f = Math.sin(r.z);
    if (r.order === "YXZ") {
      this[0] = c * e + d * b * f;
      this[4] = -c * f + d * b * e;
      this[8] = d * a;
      this[1] = a * f;
      this[5] = a * e;
      this[9] = -b;
      this[2] = -d * e + c * b * f;
      this[6] = d * f + c * b * e;
      this[10] = c * a;
    } else {
      this[0] = c * e;
      this[4] = -c * f;
      this[8] = d;
      this[1] = a * f + b * d * e;
      this[5] = a * e - b * d * f;
      this[9] = -b * c;
      this[2] = b * f - a * d * e;
      this[6] = b * e + a * d * f;
      this[10] = a * c;
    }
  }
  // Shortest rotation from the bone's local -Y axis to the unit direction.
  fromDown(v: Vec3) {
    const d = 1 - v.y;
    if (d < 1e-6) {
      this.fill(0);
      this[0] = this[15] = 1;
      this[5] = this[10] = -1;
      return;
    }
    const x = -v.z,
      z = v.x;
    this[0] = 1 - (z * z) / d;
    this[1] = z;
    this[2] = (x * z) / d;
    this[4] = -z;
    this[5] = -v.y;
    this[6] = x;
    this[8] = (x * z) / d;
    this[9] = -x;
    this[10] = 1 - (x * x) / d;
  }
}

class Angles extends Vec3 {
  order: "XYZ" | "YXZ" = "XYZ";
}

export class Joint {
  children: Joint[] = [];
  position = new Vec3();
  rotation = new Angles();
  scale = new Vec3(1, 1, 1);
  matrix = new Mat4();
  world = new Mat4();
  visible = true;
  basis?: Mat4;
  add(part: Joint) {
    this.children.push(part);
  }
  pointDownAt(direction: Vec3) {
    (this.basis ??= new Mat4()).fromDown(direction);
  }
  setBasis(x: Vec3, y: Vec3, z: Vec3) {
    (this.basis ??= new Mat4()).makeBasis(x, y, z);
  }
  updateMatrix() {
    const m = this.matrix;
    if (this.basis) m.set(this.basis);
    else m.fromAngles(this.rotation);
    for (let i = 0; i < 3; i++) {
      m[i] *= this.scale.x;
      m[i + 4] *= this.scale.y;
      m[i + 8] *= this.scale.z;
    }
    m[12] = this.position.x;
    m[13] = this.position.y;
    m[14] = this.position.z;
  }
}
