// Sculpteur de formes : primitives, bruit et surfaces lisses, sans rien toucher au DOM.
const TAU = Math.PI * 2;

export const MAT = {
  plain: 0, roof: 1, stone: 2, wood: 3, leaf: 4, window: 5, metal: 6, ground: 7,
  glow: 8, pond: 9, cloth: 10, skin: 11, scute: 12, mountain: 13, fall: 14, eye: 15,
};

export const STRIDE = 24;

export function hash(x, y = 0, z = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function noise2(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u;
  const b = hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u;
  return a * (1 - v) + b * v;
}

const colors = new Map();
function rgb(hex) {
  let value = colors.get(hex);
  if (!value) {
    const n = parseInt(hex.slice(1), 16);
    value = [n >> 16, (n >> 8) & 255, n & 255];
    colors.set(hex, value);
  }
  return value;
}

export class Mesh {
  // `simple` : version lointaine, sans détails et avec moins de facettes.
  constructor(simple = false) {
    this.simple = simple;
    this.count = 0;
    this.capacity = 512;
    this.allocate();
    this.origin = { x: 0, y: 0, z: 0, cos: 1, sin: 0, scale: 1 };
  }

  allocate(old) {
    this.buffer = new ArrayBuffer(this.capacity * STRIDE);
    this.f = new Float32Array(this.buffer);
    this.i = new Int8Array(this.buffer);
    this.u = new Uint8Array(this.buffer);
    if (old) this.u.set(old);
  }

  at(x, y, z, turn, scale, draw) {
    const o = this.origin;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const [px, py, pz] = this.place(x, y, z);
    this.origin = { x: px, y: py, z: pz, cos: o.cos * cos - o.sin * sin, sin: o.sin * cos + o.cos * sin, scale: o.scale * scale };
    draw(this);
    this.origin = o;
    return this;
  }

  detail(draw) {
    if (!this.simple) draw(this);
    return this;
  }

  place(x, y, z) {
    const o = this.origin;
    return [o.x + (x * o.cos + z * o.sin) * o.scale, o.y + y * o.scale, o.z + (z * o.cos - x * o.sin) * o.scale];
  }

  vertex(p, n, color, mat, sway = 0, seed = 0, u = 0, v = 0) {
    if (this.count === this.capacity) {
      this.capacity *= 2;
      this.allocate(this.u);
    }
    const o = this.origin;
    const at = this.count * 6;
    const byte = this.count * STRIDE;
    this.f[at] = o.x + (p[0] * o.cos + p[2] * o.sin) * o.scale;
    this.f[at + 1] = o.y + p[1] * o.scale;
    this.f[at + 2] = o.z + (p[2] * o.cos - p[0] * o.sin) * o.scale;
    this.i[byte + 12] = Math.round((n[0] * o.cos + n[2] * o.sin) * 127);
    this.i[byte + 13] = Math.round(n[1] * 127);
    this.i[byte + 14] = Math.round((n[2] * o.cos - n[0] * o.sin) * 127);
    const c = typeof color === 'string' ? rgb(color) : color;
    this.u[byte + 16] = c[0];
    this.u[byte + 17] = c[1];
    this.u[byte + 18] = c[2];
    this.u[byte + 19] = mat;
    this.u[byte + 20] = sway * 255;
    this.u[byte + 21] = seed * 255;
    this.u[byte + 22] = u * 255;
    this.u[byte + 23] = v * 255;
    this.count += 1;
  }

  tri(a, b, c, color, mat = 0, extra = {}) {
    const ux = b[0] - a[0]; const uy = b[1] - a[1]; const uz = b[2] - a[2];
    const vx = c[0] - a[0]; const vy = c[1] - a[1]; const vz = c[2] - a[2];
    let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const length = Math.hypot(...n);
    if (length < 1e-9) return;
    n = n.map((value) => value / length);
    const { normals, sway = [0, 0, 0], seed = 0 } = extra;
    [a, b, c].forEach((p, k) => this.vertex(p, normals ? normals[k] : n, color, mat, sway[k], seed));
  }

  quad(a, b, c, d, color, mat = 0, extra) {
    this.tri(a, b, c, color, mat, extra);
    this.tri(a, c, d, color, mat, extra);
  }

  // Posé sur `y`, centré en x et z ; `top` rétrécit le sommet.
  box(x, y, z, w, h, d, color, mat = 0, { top = 1, seed = 0, bottom = false } = {}) {
    const a = w / 2; const b = d / 2; const ta = a * top; const tb = b * top;
    const p = [
      [x - a, y, z - b], [x + a, y, z - b], [x + a, y, z + b], [x - a, y, z + b],
      [x - ta, y + h, z - tb], [x + ta, y + h, z - tb], [x + ta, y + h, z + tb], [x - ta, y + h, z + tb],
    ];
    const extra = { seed };
    this.quad(p[3], p[2], p[6], p[7], color, mat, extra);
    this.quad(p[2], p[1], p[5], p[6], color, mat, extra);
    this.quad(p[1], p[0], p[4], p[5], color, mat, extra);
    this.quad(p[0], p[3], p[7], p[4], color, mat, extra);
    this.quad(p[7], p[6], p[5], p[4], color, mat, extra);
    if (bottom) this.quad(p[0], p[1], p[2], p[3], color, mat, extra);
    return this;
  }

  // Toit à deux pentes, faîtage selon x ; les pignons reçoivent la couleur du mur.
  gable(x, y, z, w, h, d, color, wall = null, over = 0.03) {
    const a = w / 2 + over; const b = d / 2 + over; const drop = h * over / (d / 2);
    const ridgeA = [x - a, y + h, z]; const ridgeB = [x + a, y + h, z];
    const t = 0.02;
    for (const side of [1, -1]) {
      const e0 = [x - a, y - drop, z + b * side]; const e1 = [x + a, y - drop, z + b * side];
      if (side > 0) this.quad(e0, e1, ridgeB, ridgeA, color, MAT.roof);
      else this.quad(e1, e0, ridgeA, ridgeB, color, MAT.roof);
      const down = (p) => [p[0], p[1] - t, p[2]];
      if (side > 0) this.quad(down(e0), down(e1), e1, e0, '#4a3524', MAT.wood);
      else this.quad(down(e1), down(e0), e0, e1, '#4a3524', MAT.wood);
    }
    if (wall) {
      const i = w / 2;
      this.tri([x + i, y, z + d / 2], [x + i, y, z - d / 2], [x + i, y + h - t, z], wall);
      this.tri([x - i, y, z - d / 2], [x - i, y, z + d / 2], [x - i, y + h - t, z], wall);
    }
    return this;
  }

  hip(x, y, z, w, h, d, color, over = 0.03) {
    const a = w / 2 + over; const b = d / 2 + over; const r = Math.max(0, a - b);
    const p = [[x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], [x - a, y, z - b]];
    const l = [x - r, y + h, z]; const k = [x + r, y + h, z];
    this.quad(p[0], p[1], k, l, color, MAT.roof);
    this.quad(p[2], p[3], l, k, color, MAT.roof);
    this.tri(p[1], p[2], k, color, MAT.roof);
    this.tri(p[3], p[0], l, color, MAT.roof);
    return this;
  }

  sides(n) {
    return this.simple ? Math.max(5, Math.ceil(n / 2)) : n;
  }

  // Profil tourné : liste de [rayon, hauteur], du bas vers le haut.
  lathe(x, y, z, profile, n, color, mat = 0, { smooth = true, sway = 0, seed = 0 } = {}) {
    n = this.sides(n);
    for (let s = 1; s < profile.length; s += 1) {
      const [r0, y0] = profile[s - 1]; const [r1, y1] = profile[s];
      const slope = Math.hypot(y1 - y0, r0 - r1) || 1;
      const nr = (y1 - y0) / slope; const ny = (r0 - r1) / slope;
      for (let i = 0; i < n; i += 1) {
        const a = i / n * TAU; const b = (i + 1) / n * TAU;
        const at = (t, r, h) => [x + Math.cos(t) * r, y + h, z + Math.sin(t) * r];
        const nm = (t) => [Math.cos(t) * nr, ny, Math.sin(t) * nr];
        const mid = (a + b) / 2;
        const na = smooth ? nm(a) : nm(mid); const nb = smooth ? nm(b) : nm(mid);
        const lift = (h) => sway * Math.max(0, h);
        if (r0 > 1e-5) this.tri(at(b, r0, y0), at(a, r0, y0), at(a, r1, y1), color, mat, { normals: [nb, na, na], sway: [lift(y0), lift(y0), lift(y1)], seed });
        if (r1 > 1e-5) this.tri(at(b, r0, y0), at(a, r1, y1), at(b, r1, y1), color, mat, { normals: [nb, na, nb], sway: [lift(y0), lift(y1), lift(y1)], seed });
      }
    }
    return this;
  }

  cylinder(x, y, z, r, h, color, mat = 0, { n = 12, top = r, cap = true, seed = 0 } = {}) {
    this.lathe(x, y, z, cap ? [[r, 0], [top, h], [0, h]] : [[r, 0], [top, h]], n, color, mat, { seed });
    return this;
  }

  cone(x, y, z, r, h, color, mat = MAT.roof, n = 12) {
    return this.lathe(x, y, z, [[r * 0.94, -0.012], [r, 0], [0, h]], n, color, mat);
  }

  dome(x, y, z, r, h, color, mat = MAT.roof, n = 14) {
    const steps = this.simple ? 3 : 6;
    const profile = [];
    for (let i = 0; i <= steps; i += 1) profile.push([r * Math.cos(i / steps * Math.PI / 2), h * Math.sin(i / steps * Math.PI / 2)]);
    profile[steps][0] = 0;
    return this.lathe(x, y, z, profile, n, color, mat);
  }

  ball(x, y, z, r, color, mat = 0, { n = 10, squash = 1, sway = 0, seed = 0 } = {}) {
    const steps = this.simple ? 4 : 7;
    const profile = [];
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps * Math.PI - Math.PI / 2;
      profile.push([i === 0 || i === steps ? 0 : Math.cos(t) * r, Math.sin(t) * r * squash]);
    }
    return this.lathe(x, y, z, profile, n, color, mat, { sway, seed });
  }

  beam(a, b, r, color = '#5b3f28', mat = MAT.wood, n = 5) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const length = Math.hypot(...d) || 1;
    const w = d.map((value) => value / length);
    const up = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let u = [up[1] * w[2] - up[2] * w[1], up[2] * w[0] - up[0] * w[2], up[0] * w[1] - up[1] * w[0]];
    const ul = Math.hypot(...u);
    u = u.map((value) => value / ul);
    const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    const [ra, rb] = Array.isArray(r) ? r : [r, r];
    for (let i = 0; i < n; i += 1) {
      const dir = (t) => [0, 1, 2].map((k) => u[k] * Math.cos(t) + v[k] * Math.sin(t));
      const n0 = dir(i / n * TAU); const n1 = dir((i + 1) / n * TAU);
      const p = (q, m, k) => [q[0] + m[0] * k, q[1] + m[1] * k, q[2] + m[2] * k];
      this.tri(p(a, n0, ra), p(a, n1, ra), p(b, n1, rb), color, mat, { normals: [n0, n1, n1] });
      this.tri(p(a, n0, ra), p(b, n1, rb), p(b, n0, rb), color, mat, { normals: [n0, n1, n0] });
    }
    return this;
  }

  disc(x, y, z, r, color, mat = 0, n = 14, inner = 0) {
    n = this.sides(n);
    const up = [0, 1, 0];
    for (let i = 0; i < n; i += 1) {
      const p = (k, q) => [x + Math.cos(k / n * TAU) * q, y, z + Math.sin(k / n * TAU) * q];
      if (inner) this.quad(p(i + 1, inner), p(i, inner), p(i, r), p(i + 1, r), color, mat, {});
      else this.tri([x, y, z], p(i + 1, r), p(i, r), color, mat, { normals: [up, up, up] });
    }
    return this;
  }

  // Anneau debout dans le plan xy.
  ring(x, y, z, r, tube, color, mat = 0, n = 28, from = 0, to = TAU) {
    n = this.sides(n);
    for (let i = 0; i < n; i += 1) {
      const a = from + (to - from) * i / n; const b = from + (to - from) * (i + 1) / n;
      this.beam([x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], tube, color, mat, this.simple ? 4 : 7);
    }
    return this;
  }

  // Copie un modèle préparé dans un lot, tourné, agrandi et déplacé.
  stamp(model, x, y, z, turn = 0, scale = 1, seed = 0) {
    while (this.count + model.count > this.capacity) {
      this.capacity *= 2;
      this.allocate(this.u.subarray(0, this.count * STRIDE));
    }
    const cos = Math.cos(turn); const sin = Math.sin(turn);
    this.u.set(model.u.subarray(0, model.count * STRIDE), this.count * STRIDE);
    const shift = Math.round(seed * 255);
    for (let k = 0; k < model.count; k += 1) {
      const at = (this.count + k) * 6; const byte = at * 4;
      const px = this.f[at]; const pz = this.f[at + 2];
      this.f[at] = x + (px * cos + pz * sin) * scale;
      this.f[at + 1] = y + this.f[at + 1] * scale;
      this.f[at + 2] = z + (pz * cos - px * sin) * scale;
      const nx = this.i[byte + 12]; const nz = this.i[byte + 14];
      this.i[byte + 12] = nx * cos + nz * sin;
      this.i[byte + 14] = nz * cos - nx * sin;
      this.u[byte + 21] = (this.u[byte + 21] + shift) & 255;
    }
    this.count += model.count;
    return this;
  }

  bytes() {
    return this.u.subarray(0, this.count * STRIDE);
  }
}

// Surface lisse d'un volume défini par sa distance (« surface nets »), pour les corps vivants.
export function skinSurface(mesh, distance, min, max, steps, color, mat) {
  const [nx, ny, nz] = steps;
  const size = [0, 1, 2].map((k) => (max[k] - min[k]) / steps[k]);
  const at = (i, j, k) => [min[0] + i * size[0], min[1] + j * size[1], min[2] + k * size[2]];
  const index = (i, j, k) => (k * (ny + 1) + j) * (nx + 1) + i;
  const field = new Float32Array((nx + 1) * (ny + 1) * (nz + 1));
  for (let k = 0; k <= nz; k += 1) for (let j = 0; j <= ny; j += 1) for (let i = 0; i <= nx; i += 1) field[index(i, j, k)] = distance(...at(i, j, k));
  const points = new Map();
  const point = (i, j, k) => {
    const id = index(i, j, k);
    if (points.has(id)) return points.get(id);
    let sum = [0, 0, 0]; let hits = 0;
    const corner = (c) => [i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2)];
    for (let c = 0; c < 8; c += 1) for (const axis of [1, 2, 4]) {
      if (c & axis) continue;
      const p = corner(c); const q = corner(c | axis);
      const a = field[index(...p)]; const b = field[index(...q)];
      if (a < 0 === b < 0) continue;
      const t = a / (a - b);
      const pa = at(...p); const pb = at(...q);
      sum = sum.map((value, m) => value + pa[m] + (pb[m] - pa[m]) * t);
      hits += 1;
    }
    const p = sum.map((value) => value / hits);
    const e = 0.01;
    const g = [distance(p[0] + e, p[1], p[2]) - distance(p[0] - e, p[1], p[2]), distance(p[0], p[1] + e, p[2]) - distance(p[0], p[1] - e, p[2]), distance(p[0], p[1], p[2] + e) - distance(p[0], p[1], p[2] - e)];
    const length = Math.hypot(...g) || 1;
    const result = { p, n: g.map((value) => value / length) };
    points.set(id, result);
    return result;
  };
  const face = (a, b, c, d, flip) => {
    const list = flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d];
    for (const { p, n } of list) mesh.vertex(p, n, typeof color === 'function' ? color(p, n) : color, mat);
  };
  for (let k = 1; k < nz; k += 1) for (let j = 1; j < ny; j += 1) for (let i = 1; i < nx; i += 1) {
    const inside = field[index(i, j, k)] < 0;
    if (inside !== field[index(i + 1, j, k)] < 0) face(point(i, j - 1, k - 1), point(i, j, k - 1), point(i, j, k), point(i, j - 1, k), !inside);
    if (inside !== field[index(i, j + 1, k)] < 0) face(point(i - 1, j, k - 1), point(i - 1, j, k), point(i, j, k), point(i, j, k - 1), !inside);
    if (inside !== field[index(i, j, k + 1)] < 0) face(point(i - 1, j - 1, k), point(i, j - 1, k), point(i, j, k), point(i - 1, j, k), !inside);
  }
  return mesh;
}
