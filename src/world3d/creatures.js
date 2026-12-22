// Habitants de l'océan pour la carte du monde. Longueur proche de 2, tête vers +x, flottaison à y = 0.
import { MAT, Mesh, skinSurface } from './mesh.js';
import { boulder, buildingModel, oak } from './buildings.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const blend = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return lerp(b, a, h) - k * h * (1 - h); };
const ball = (x, y, z, c, r) => (Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]) - 1) * Math.min(...r);
function tube(x, y, z, a, b, ra, rb) {
  const d = b.map((value, k) => value - a[k]);
  const t = clamp(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2), 0, 1);
  return Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - lerp(ra, rb, t);
}
const shade = (back, belly) => (p, n) => back.map((value, k) => Math.round(lerp(value, belly[k], clamp(0.2 - n[1] * 1.4, 0, 1))));

const CREATURES = {
  whale(m) {
    skinSurface(m, (x, y, s) => {
      const z = Math.abs(s);
      let d = ball(x, y, z, [0.2, 0.02, 0], [0.86, 0.3, 0.36]);
      d = blend(d, tube(x, y, z, [-0.4, 0.04, 0], [-1.05, 0.1, 0], 0.2, 0.05), 0.14);
      d = blend(d, ball(x, y, z, [-1.12, 0.13, 0.2], [0.15, 0.035, 0.26]), 0.06);
      d = blend(d, ball(x, y, z, [0.3, -0.1, 0.44], [0.13, 0.035, 0.28]), 0.06);
      return blend(d, ball(x, y, z, [-0.34, 0.27, 0], [0.13, 0.12, 0.025]), 0.05);
    }, [-1.36, -0.4, -0.8], [1.16, 0.5, 0.8], [76, 28, 50], shade([52, 78, 98], [196, 210, 206]), MAT.skin);
  },
  crab(m) {
    skinSurface(m, (x, y, s) => {
      const z = Math.abs(s);
      let d = ball(x, y, z, [0, 0.12, 0], [0.5, 0.26, 0.68]);
      d = blend(d, tube(x, y, z, [0.3, 0.08, 0.5], [0.72, 0.16, 0.62], 0.1, 0.09), 0.06);
      d = blend(d, ball(x, y, z, [0.95, 0.22, 0.5], [0.26, 0.13, 0.17]), 0.05);
      d = Math.max(d, -ball(x, y, z, [1.14, 0.24, 0.45], [0.16, 0.2, 0.035]));
      for (let i = 0; i < 3; i += 1) d = blend(d, Math.min(tube(x, y, z, [0.1 - i * 0.2, 0.08, 0.55], [0.12 - i * 0.32, 0.22, 0.9], 0.06, 0.05), tube(x, y, z, [0.12 - i * 0.32, 0.22, 0.9], [0.14 - i * 0.42, -0.14, 1.08], 0.05, 0.02)), 0.03);
      return blend(d, tube(x, y, z, [0.42, 0.24, 0.14], [0.5, 0.42, 0.16], 0.03, 0.045), 0.03);
    }, [-0.85, -0.2, -1.2], [1.3, 0.52, 1.2], [60, 24, 70], shade([168, 66, 44], [214, 170, 120]), MAT.skin);
    m.stamp(buildingModel('citadel', true), -0.1, 0.33, 0, 0, 0.62);
  },
  manta(m) {
    skinSurface(m, (x, y, s) => {
      const z = Math.abs(s); const lift = z * z * 0.2;
      let d = ball(x, y, z, [0.1, 0, 0], [0.52, 0.13, 0.3]);
      const wing = Math.max(Math.abs(y - lift) - 0.05 * clamp(1.15 - z, 0.12, 1), x - (0.5 - z * 0.62), -0.42 - x + z * 0.12, z - 1.14);
      d = blend(d, wing * 0.75, 0.09);
      d = blend(d, tube(x, y, z, [-0.36, 0, 0], [-1.25, 0.08, 0], 0.045, 0.008), 0.05);
      return blend(d, tube(x, y, z, [0.5, 0, 0.13], [0.78, -0.02, 0.1], 0.045, 0.02), 0.04);
    }, [-1.32, -0.22, -1.2], [0.86, 0.36, 1.2], [70, 20, 76], shade([74, 92, 156], [226, 222, 236]), MAT.skin);
  },
  leviathan(m) {
    skinSurface(m, (x, y, s) => {
      const z = Math.abs(s); let d = 9;
      for (const [cx, w] of [[0.05, 0.3], [-0.62, 0.23], [-1.12, 0.14]]) d = blend(d, Math.hypot(Math.hypot(x - cx, y + 0.12) - w * 1.12, z) - w * 0.55, 0.05);
      d = blend(d, tube(x, y, z, [0.42, -0.15, 0], [0.62, 0.5, 0], 0.17, 0.12), 0.08);
      d = blend(d, ball(x, y, z, [0.78, 0.58, 0], [0.26, 0.12, 0.14]), 0.08);
      return blend(d, tube(x, y, z, [0.62, 0.64, 0.08], [0.4, 0.86, 0.15], 0.035, 0.006), 0.03);
    }, [-1.36, -0.4, -0.36], [1.1, 0.92, 0.36], [78, 42, 24], shade([34, 72, 78], [116, 150, 128]), MAT.skin);
    for (const s of [-1, 1]) m.ball(0.86, 0.63, s * 0.12, 0.03, '#ffd34d', MAT.glow, { n: 7 });
  },
  island(m) {
    m.lathe(0, -0.3, 0, [[1.05, 0], [0.98, 0.3], [0.8, 0.37], [0.4, 0.42], [0, 0.44]], 22, '#dcc894', MAT.plain);
    m.lathe(0, 0, 0, [[0.72, 0.06], [0.6, 0.15], [0.3, 0.2], [0, 0.22]], 18, '#5d8d43', MAT.leaf);
    boulder(m, -0.22, -0.2, 0.42, 3); boulder(m, 0.12, -0.34, 0.28, 5);
    for (let i = 0; i < 8; i += 1) m.at(Math.cos(i * 2.4) * 0.42, 0.13, Math.sin(i * 2.4) * 0.42, 0, 0.7, () => oak(m, 0, 0, 0.5, i / 8));
    m.stamp(buildingModel('temple', true), 0.3, 0.17, 0.24, 0.6, 0.55);
  },
};

export function creatureModel(kind) {
  const m = new Mesh();
  CREATURES[kind](m);
  return m;
}
