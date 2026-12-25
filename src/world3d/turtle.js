// La tortue-monde : carapace, montagnes frontières, tête et nageoires.
// Unité : le rayon de la cité. L'axe +x va vers la tête, y monte, la mer est à SEA.
import { MAT, Mesh, hash, noise2, skinSurface } from './mesh.js';
import { buildingModel, oak, pine } from './buildings.js';

const TAU = Math.PI * 2;
export const SEA = -0.4;
const lerp = (a, b, t) => a + (b - a) * t;
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Deux cols laissent partir les rivières vers la mer.
export const PASSES = [0.55, 1.95];
// Au fond, face au joueur, un cirque : la chute tombe de la falaise dans un lac.
export const BASIN = 4.35;
const turnFrom = (angle, to) => Math.atan2(Math.sin(angle - to), Math.cos(angle - to));
// Côté du spectateur, dans le repère de la tortue : le relief s'y abaisse pour montrer la cité.
export const FRONT = 1.13;
export const RIM = 1.53;
const gap = (angle) => Math.min(...PASSES.map((pass) => Math.abs(Math.atan2(Math.sin(angle - pass), Math.cos(angle - pass)))));

export function reach(angle) {
  // La carapace s'allonge vers la tête et la queue.
  return 1 + 0.1 * Math.cos(angle) ** 2;
}

function ridge(x, y) {
  let sum = 0; let amp = 0.55; let frequency = 1;
  for (let i = 0; i < 4; i += 1) { sum += amp * (1 - Math.abs(noise2(x * frequency + i * 17, y * frequency + i * 9) * 2 - 1)); amp *= 0.5; frequency *= 2.1; }
  return sum;
}

// Hauteur du relief entre la cité (1) et le bord des écailles (1,3).
export function mountainHeight(angle, r) {
  const t = (r - 1.005) / 0.27;
  if (t <= 0 || t >= 1) return 0;
  const facing = 1 - 0.68 * step(1.7, 0.7, Math.abs(Math.atan2(Math.sin(angle - FRONT), Math.cos(angle - FRONT))));
  const envelope = facing * step(0, 0.55, t) * step(1, 0.6, t);
  const x = Math.cos(angle) * r * 6.4 + 30; const y = Math.sin(angle) * r * 6.4 + 30;
  const peaks = 0.35 + 0.65 * noise2(Math.cos(angle) * 2.6 + 9, Math.sin(angle) * 2.6 + 9);
  const natural = envelope * (0.03 + 0.4 * peaks * ridge(x, y) ** 2.1) * (0.12 + 0.88 * step(0.05, 0.2, gap(angle)));
  const off = Math.abs(turnFrom(angle, BASIN));
  if (off > 0.34) return natural;
  // Entaille entre deux épaules plus hautes, paroi en gradins irréguliers.
  const rough = noise2(angle * 46, r * 40) - 0.5;
  const foot = 1.062 + off * 0.16 + rough * 0.012 * step(0.03, 0.08, off);
  const crown = 0.19 + 0.13 * step(0.045, 0.17, off) * (0.75 + 0.5 * noise2(angle * 24, 7)) + rough * 0.03 * step(0.03, 0.07, off);
  const cliff = crown * step(foot, foot + 0.028 + off * 0.16, r) * step(1.27, 1.13 + off * 0.2, r);
  return Math.max(natural * step(0.05, 0.2, off), lerp(natural, cliff, step(0.34, 0.16, off + rough * 0.06)));
}

function shellHeight(r) {
  const t = Math.max(0, Math.min(1, (r - 1.26) / 0.44));
  return -0.52 * (1 - Math.sqrt(1 - Math.min(0.995, t * t)));
}

export function shellPoint(angle, r) {
  const stretch = lerp(1, reach(angle), step(1.1, 1.5, r));
  let y = shellHeight(r) + mountainHeight(angle, r);
  if (r > 1.27) {
    // Écussons : sillons profonds, plaques bombées, bord marginal relevé.
    const plates = r > 1.56 ? 26 : 13;
    const u = ((angle / TAU * plates) % 1 + 1) % 1;
    const v = r > 1.56 ? (r - 1.56) / 0.16 : (r - 1.27) / 0.29;
    const edge = Math.min(u, 1 - u, v, 1 - v);
    y += 0.028 * step(0, 0.16, edge) + 0.016 * step(0.1, 0.5, edge) - 0.02;
    if (r > 1.64) y += 0.03 * step(1.64, 1.72, r);
  }
  // Le flanc plonge vite : la cité garde presque toute la place.
  const out = (r > 1.26 ? 1.26 + (r - 1.26) * 0.6 : r) * stretch;
  return [Math.cos(angle) * out, y, Math.sin(angle) * out];
}

export function shellMesh(tier, coarse = false) {
  const m = new Mesh();
  const rings = [];
  const inner = coarse ? 9 : 26; const outer = coarse ? 9 : 28;
  for (let i = 0; i <= inner; i += 1) rings.push(1 + i / inner * 0.263);
  for (let i = 1; i <= outer; i += 1) rings.push(1.263 + i / outer * 0.456);
  const around = coarse ? 130 : 420;
  const points = rings.map((r) => Array.from({ length: around + 1 }, (_, k) => shellPoint(k / around * TAU, r)));
  const normal = (i, k) => {
    const a = points[Math.max(0, i - 1)][k]; const b = points[Math.min(rings.length - 1, i + 1)][k];
    const c = points[i][(k + around - 1) % around]; const d = points[i][(k + 1) % around];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    const n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]];
    const length = Math.hypot(...n) || 1;
    return n.map((value) => value / length * (n[1] < 0 && Math.abs(n[1]) > 1e-9 ? -1 : 1));
  };
  const normals = rings.map((_, i) => Array.from({ length: around + 1 }, (__, k) => normal(i, k % around)));
  const old = Math.min(1, tier / 4);
  const scute = [lerp(116, 128, old), lerp(132, 96, old), lerp(78, 62, old)].map(Math.round);
  const color = (r) => (r > 1.275 ? scute : [126, 120, 104]);
  const put = (i, k) => {
    const r = rings[i]; const plates = r > 1.56 ? 26 : 13;
    const u = ((k / around * plates) % 1); const v = r > 1.56 ? (r - 1.56) / 0.17 : (r - 1.27) / 0.29;
    m.vertex(points[i][k], normals[i][k], color(r), r > 1.275 ? MAT.scute : MAT.mountain, 0, 0, u, Math.max(0, Math.min(1, v)));
  };
  for (let i = 1; i < rings.length; i += 1) for (let k = 0; k < around; k += 1) {
    put(i - 1, k); put(i - 1, k + 1); put(i, k + 1);
    put(i - 1, k); put(i, k + 1); put(i, k);
  }
  if (coarse) {
    // Dos des tortues lointaines : prairie, bosquets et un village.
    m.lathe(0, 0, 0, [[1.01, 0], [0.7, -0.012], [0, -0.012]], 40, '#7e7868', MAT.mountain);
  }
  // Dessous de la carapace, visible sous l'eau.
  m.lathe(0, 0, 0, [[0, -0.74], [0.9, -0.7], [1.3, -0.6], [1.52, -0.5]], 48, '#b9a878', MAT.skin);
  return m;
}

// Forêts des contreforts : `scale` rend les arbres à la taille d'une case.
export function foothillTrees(scale) {
  const m = new Mesh(true);
  const total = Math.round(Math.min(620, 26 * scale + 60));
  for (let i = 0; i < total; i += 1) {
    const angle = i * 2.399963; const r = 1.02 + ((i * 0.618) % 1) * 0.25;
    const h = mountainHeight(angle, r);
    if (h > 0.13 || gap(angle) < 0.07 || (Math.abs(turnFrom(angle, BASIN)) < 0.13 && r < 1.11)) continue;
    const [x, y, z] = shellPoint(angle, r);
    m.at(x, y - 0.004, z, 0, 1 / scale, () => (i % 5 ? pine(m, 0, 0, 0.55 + (i % 7) * 0.06, (i % 9) / 9) : oak(m, 0, 0, 0.5, (i % 9) / 9)));
  }
  return m;
}

export function villageMesh() {
  const m = new Mesh(true);
  for (let i = 0; i < 46; i += 1) {
    const angle = i * 2.399963; const r = Math.sqrt(i / 46) * 0.9;
    const x = Math.cos(angle) * r; const z = Math.sin(angle) * r;
    if (i % 3 === 0) m.at(x, -0.012, z, 0, 0.26, () => oak(m, 0, 0, 0.6, i / 46));
    else if (i % 3 === 1) m.at(x, -0.012, z, 0, 0.26, () => pine(m, 0, 0, 0.7, i / 46));
    else m.stamp(buildingModel(['home', 'farm', 'watchtower', 'temple'][i % 4], true), x, -0.012, z, 0, 0.2);
  }
  return m;
}

// Pied des chutes, dans le repère de la tortue : brume et écume s'y accrochent.
const LIP = 1.49;
const plunge = (angle, s) => {
  const [x, y, z] = shellPoint(angle, LIP);
  const out = 0.155 * s * reach(angle);
  return [x + Math.cos(angle) * out, y + 0.02 - (y + 0.02 - SEA + 0.03) * s * s, z + Math.sin(angle) * out];
};
export const FALLS = [
  ...PASSES.map((angle) => ({ p: plunge(angle, 0.97), out: angle, w: 0.03 })),
  { p: [Math.cos(BASIN) * 1.05, 0, Math.sin(BASIN) * 1.05], out: BASIN + Math.PI, w: 0.035 },
];

// Nappe d'eau : `at(t, side)` place un bord à l'autre ; `free` vaut 0 sur la roche, 1 en chute libre.
function sheet(m, rows, columns, tone, at, free) {
  const point = (i, k) => at(i / rows, k / columns * 2 - 1);
  const put = (i, k) => {
    const p = point(i, k); const a = point(Math.max(0, i - 1), k); const b = point(Math.min(rows, i + 1), k);
    const c = point(i, Math.max(0, k - 1)); const d = point(i, Math.min(columns, k + 1));
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = (Math.hypot(...n) || 1) * (n[1] < 0 ? -1 : 1);
    m.vertex(p, n.map((value) => value / length), tone, MAT.fall, 0, free(i / rows), k / columns, i / rows);
  };
  for (let i = 0; i < rows; i += 1) for (let k = 0; k < columns; k += 1) { put(i, k); put(i, k + 1); put(i + 1, k + 1); put(i, k); put(i + 1, k + 1); put(i + 1, k); }
}

export function waterfallMesh() {
  const m = new Mesh();
  const tones = ['#c8f2f6', '#a8e2ee', '#88d0e4'];
  for (const angle of PASSES) {
    // Source, rivière sinueuse sur le relief, puis saut dans la mer en nappes décalées.
    const bend = (r) => angle + 0.014 * Math.sin(r * 38 + angle) * step(1, 1.1, r) * step(1.48, 1.36, r);
    const width = (r) => 0.012 + 0.02 * step(1.03, 1.3, r) + 0.024 * step(1.07, 1.035, r) + 0.004 * Math.sin(r * 90);
    sheet(m, 60, 4, tones[0], (t, side) => {
      const r = lerp(1.012, LIP, t); const [x, y, z] = shellPoint(bend(r) + side * width(r) * step(0, 0.05, t) / r, r);
      return [x, y + 0.014 + 0.005 * (1 - side * side), z];
    }, (t) => 0.55 * step(0.62, 1, t));
    tones.forEach((tone, k) => sheet(m, 16, 7, tone, (t, side) => {
      const s = lerp(0, 1, t); const wide = (0.034 + 0.018 * s) * (1 - k * 0.12);
      const [x, y, z] = plunge(angle + side * wide / 1.4, s);
      const push = (k - 1) * 0.011 * s + 0.012 * (1 - side * side) * s;
      return [x + Math.cos(angle) * push, y, z + Math.sin(angle) * push];
    }, () => 1));
  }
  // Grande chute du cirque : du plateau au lac, avec deux filets sur les côtés.
  const top = 0.2;
  for (const [offset, wide, reachIn] of [[0, 0.036, 0.036], [0, 0.03, 0.045], [-0.05, 0.006, 0.03], [0.047, 0.008, 0.032]]) {
    const angle = BASIN + offset; const edge = 1.09 + Math.abs(offset) * 0.16;
    sheet(m, 26, 6, tones[offset ? 1 : 0], (t, side) => {
      const run = Math.min(1, t / 0.18); const s = Math.max(0, (t - 0.18) / 0.82);
      const r = lerp(edge + 0.1, edge, run) - reachIn * s; const a = angle + side * wide * (1 + s * 0.35) * (0.7 + 0.3 * run);
      const y = lerp(Math.max(mountainHeight(angle, r) + 0.012, run < 1 ? 0 : top), 0.004, s * s);
      return [Math.cos(a) * r, y + 0.004 * (1 - side * side), Math.sin(a) * r];
    }, (t) => step(0.12, 0.24, t));
  }
  // Le lac, bordé de rochers.
  const c = [Math.cos(BASIN), Math.sin(BASIN)];
  const shore = (k) => { const a = k / 40 * TAU; const wob = 1 + 0.12 * Math.sin(a * 3 + 1); const across = Math.cos(a) * 0.115 * wob; const deep = 1.041 + Math.sin(a) * 0.031 * wob; return [c[0] * deep - c[1] * across, 0.005, c[1] * deep + c[0] * across]; };
  for (let k = 0; k < 40; k += 1) {
    m.tri([c[0] * 1.041, 0.005, c[1] * 1.041], shore(k + 1), shore(k), '#7fd0d8', MAT.pond);
    const [x, , z] = shore(k); const s = 0.007 + 0.008 * hash(k, 5);
    m.dome(x, -0.002, z, s, s * 0.8, '#8d887c', MAT.stone, 6);
  }
  return m;
}

const ellipsoid = (p, c, r) => {
  const q = [(p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]];
  const k = Math.hypot(...q);
  return (k - 1) * Math.min(...r);
};
const blend = (a, b, k) => { const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (b - a) / k)); return lerp(b, a, h) - k * h * (1 - h); };
function capsule(p, a, b, ra, rb) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)));
  return Math.hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t, p[2] - a[2] - d[2] * t) - lerp(ra, rb, t);
}

const PALE = [196, 186, 138];
const skinColor = (tier) => {
  const back = [[92, 140, 104], [88, 130, 100], [98, 128, 96], [112, 120, 92], [122, 116, 92]][tier];
  return (p, n) => { const t = step(0.1, -0.7, n[1]); return back.map((value, k) => Math.round(lerp(value, PALE[k], t))); };
};

// Repère local de la tête : origine à la base du cou.
export function headMesh(tier) {
  const m = new Mesh();
  const head = (x, y, z0) => {
    const z = Math.abs(z0); const p = [x, y, z];
    let d = capsule(p, [-0.3, -0.1, 0], [0.42, 0.1, 0], 0.25, 0.185);
    d = blend(d, ellipsoid(p, [0.66, 0.2, 0], [0.31, 0.2, 0.225]), 0.12);
    d = blend(d, ellipsoid(p, [0.9, 0.14, 0], [0.19, 0.13, 0.135]), 0.09);
    d = blend(d, ellipsoid(p, [1.05, 0.09, 0], [0.055, 0.1, 0.05]), 0.05);
    d = blend(d, ellipsoid(p, [0.74, 0.305, 0.12], [0.15, 0.045, 0.06]), 0.05);
    d = blend(d, ellipsoid(p, [0.6, 0.1, 0.16], [0.16, 0.1, 0.07]), 0.07);
    // Fente du bec, orbite et plis du cou.
    const lip = 0.075 + (x - 0.75) * 0.05;
    if (x > 0.66) d = Math.max(d, 0.0085 - Math.abs(y - lip) - Math.max(0, 0.76 - x) * 0.3);
    d = -blend(-d, Math.hypot(x - 0.8, y - 0.225, z - 0.205) - 0.052, 0.02);
    d = Math.max(d, -(Math.hypot(x - 1.04, y - 0.17, z - 0.035) - 0.014));
    if (x < 0.42) d += Math.sin(x * 46) * 0.006 * step(0.42, 0.25, x);
    return d;
  };
  skinSurface(m, head, [-0.5, -0.4, -0.36], [1.16, 0.45, 0.36], [84, 46, 40], skinColor(tier), MAT.skin);
  for (const s of [-1, 1]) m.ball(0.8, 0.225, s * 0.178, 0.05, '#c98f2e', MAT.eye, { n: 18 });
  return m;
}

// Nageoire : lame souple effilée, bord d'attaque épais. `side` ±1.
export function flipperMesh(tier, side, rear) {
  const m = new Mesh();
  const path = rear
    ? [[0, 0, 0.17], [-0.1, 0.24, 0.17], [-0.24, 0.44, 0.13], [-0.4, 0.56, 0.06]]
    : [[0, 0, 0.21], [0.13, 0.32, 0.23], [0.1, 0.68, 0.19], [-0.08, 1.0, 0.13], [-0.36, 1.26, 0.05]];
  const blade = (x, y, z0) => {
    const z = z0 * side; let d = 9;
    for (let i = 1; i < path.length; i += 1) {
      const [ax, az, ar] = path[i - 1]; const [bx, bz, br] = path[i];
      const flat = 3.4 + i * 0.7;
      d = blend(d, capsule([x, y * flat, z], [ax, 0, az], [bx, 0, bz], ar, br) / (i === 1 ? 1.5 : 2.4), 0.05);
    }
    return d;
  };
  const far = rear ? 0.66 : 1.36;
  skinSurface(m, blade, [rear ? -0.52 : -0.5, -0.16, side > 0 ? -0.26 : -far], [0.42, 0.16, side > 0 ? far : 0.26], [44, 18, rear ? 42 : 72], skinColor(tier), MAT.skin);
  return m;
}

export function tailMesh(tier) {
  const m = new Mesh();
  skinSurface(m, (x, y, z) => capsule([x, y, z], [0.1, 0, 0], [-0.42, -0.05, 0], 0.13, 0.015), [-0.5, -0.2, -0.2], [0.26, 0.2, 0.2], [40, 20, 20], skinColor(tier), MAT.skin);
  return m;
}
