// Les 24 bâtiments, les faubourgs et la végétation. Une case mesure 1 × 1.
import { MAT, Mesh, hash } from './mesh.js';

const TAU = Math.PI * 2;
const PLASTER = '#e9dcc0';
const TIMBER = '#5b3f28';
const STONE = '#a39c8c';
const DARK_STONE = '#77736b';
const TERRACOTTA = '#a04b34';
const TEAL = '#2b6663';
const SLATE = '#46586a';
const GOLD = '#d9b04f';
const GLASS = '#f4c878';

function windowAt(m, x, y, z, side, w = 0.07, h = 0.09) {
  m.detail(() => {
    const seed = hash(x * 97 + 13, y * 89, z * 83 + side * 7);
    if (side === 0) {
      m.box(x, y - 0.012, z, w + 0.028, h + 0.024, 0.014, TIMBER, MAT.wood);
      m.box(x, y, z + 0.004, w, h, 0.016, GLASS, MAT.window, { seed });
    } else {
      m.box(x, y - 0.012, z, 0.014, h + 0.024, w + 0.028, TIMBER, MAT.wood);
      m.box(x + 0.004, y, z, 0.016, h, w, GLASS, MAT.window, { seed });
    }
  });
}

function door(m, x, z, side = 0, w = 0.1, h = 0.16, color = '#6d3f28') {
  if (side === 0) m.box(x, 0, z, w, h, 0.03, color, MAT.wood);
  else m.box(x, 0, z, 0.03, h, w, color, MAT.wood);
}

function house(m, x, z, w, d, h, { roof = TERRACOTTA, wall = PLASTER, pitch = 0.62, chimney = true, turn = 0, floors = 1 } = {}) {
  m.at(x, 0, z, turn, 1, () => {
    m.box(0, 0, 0, w + 0.03, 0.045, d + 0.03, DARK_STONE, MAT.stone);
    m.box(0, 0.045, 0, w, h - 0.045, d, wall);
    m.gable(0, h, 0, w, d * pitch, d, roof, wall);
    m.detail(() => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(sx * w / 2, 0.04, sz * d / 2, 0.026, h - 0.04, 0.026, TIMBER, MAT.wood);
      m.box(0, h - 0.03, d / 2, w, 0.026, 0.022, TIMBER, MAT.wood);
      m.box(w / 2, h - 0.03, 0, 0.022, 0.026, d, TIMBER, MAT.wood);
    });
    door(m, -w * 0.18, d / 2 + 0.008);
    for (let f = 0; f < floors; f += 1) {
      const y = 0.1 + f * 0.16;
      windowAt(m, w * 0.22, y, d / 2 + 0.004, 0);
      if (f) windowAt(m, -w * 0.2, y, d / 2 + 0.004, 0);
      windowAt(m, w / 2 + 0.004, y, d * 0.18, 1);
      windowAt(m, w / 2 + 0.004, y, -d * 0.2, 1);
    }
    if (chimney) {
      m.box(w * 0.26, h, -d * 0.2, 0.075, d * pitch + 0.04, 0.075, '#8b6a58', MAT.stone);
      m.detail(() => m.box(w * 0.26, h + d * pitch + 0.03, -d * 0.2, 0.095, 0.025, 0.095, DARK_STONE, MAT.stone));
    }
  });
}

function banner(m, x, y, z, color = '#b8413a', size = 0.16) {
  m.beam([x, y, z], [x, y + size * 1.7, z], 0.008);
  m.tri([x, y + size * 1.65, z], [x, y + size * 0.95, z], [x + size, y + size * 1.3, z], color, MAT.cloth, { sway: [0, 0, 1] });
  m.tri([x, y + size * 0.95, z], [x, y + size * 1.65, z], [x + size, y + size * 1.3, z], color, MAT.cloth, { sway: [0, 0, 1] });
}

function crenels(m, x, y, z, w, d, color = STONE, step = 0.1) {
  m.detail(() => {
    for (let t = -w / 2; t <= w / 2 + 0.001; t += step) for (const s of [-1, 1]) m.box(x + t, y, z + s * d / 2, step * 0.55, 0.055, 0.05, color, MAT.stone);
    for (let t = -d / 2 + step; t < d / 2; t += step) for (const s of [-1, 1]) m.box(x + s * w / 2, y, z + t, 0.05, 0.055, step * 0.55, color, MAT.stone);
  });
}

function tower(m, x, z, r, h, { roof = SLATE, cap = 0.3, color = STONE, n = 14 } = {}) {
  m.lathe(x, 0, z, [[r * 1.18, 0], [r, h * 0.16], [r * 0.94, h * 0.84], [r * 1.16, h * 0.9], [r * 1.16, h], [0, h]], n, color, MAT.stone);
  if (roof) {
    m.cone(x, h, z, r * 1.32, cap, roof, MAT.roof, n);
    m.detail(() => m.ball(x, h + cap, z, 0.018, GOLD, MAT.metal));
  }
  m.detail(() => {
    for (let k = 0; k < 3; k += 1) windowAt(m, x + r * 0.96, h * (0.3 + k * 0.2), z, 1, 0.035, 0.07);
    for (let k = 0; k < 2; k += 1) windowAt(m, x, h * (0.4 + k * 0.22), z + r * 0.96, 0, 0.035, 0.07);
  });
}

function crate(m, x, z, s = 0.08, y = 0) {
  m.detail(() => m.box(x, y, z, s, s, s, '#9a7044', MAT.wood));
}

function barrel(m, x, z, y = 0) {
  m.detail(() => m.lathe(x, y, z, [[0.032, 0], [0.04, 0.04], [0.032, 0.085], [0, 0.085]], 8, '#83562f', MAT.wood));
}

function fence(m, x0, z0, x1, z1) {
  m.detail(() => {
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.12));
    for (let i = 0; i <= n; i += 1) m.box(x0 + (x1 - x0) * i / n, 0, z0 + (z1 - z0) * i / n, 0.018, 0.09, 0.018, '#7b5a39', MAT.wood);
    m.beam([x0, 0.065, z0], [x1, 0.065, z1], 0.007);
  });
}

export function pine(m, x, z, h, seed = 0) {
  m.cylinder(x, 0, z, h * 0.05, h * 0.3, '#5a412b', MAT.wood, { n: 6, cap: false });
  const greens = ['#1f4d33', '#2a5f3c', '#356f44'];
  const tiers = m.simple ? 2 : 4;
  for (let i = 0; i < tiers; i += 1) {
    const t = i / tiers;
    const r = h * 0.3 * (1 - t * 0.72);
    const y = h * (0.18 + t * 0.66);
    m.lathe(x, y, z, [[r * 0.35, 0.03 * h], [r, -0.04 * h], [0, h * (0.98 - 0.18 - t * 0.66) * (m.simple ? 1 : 0.62)]], 9, greens[(i + Math.floor(seed * 3)) % 3], MAT.leaf, { sway: 0.5, seed });
  }
}

export function oak(m, x, z, h, seed = 0, tint = null) {
  m.cylinder(x, 0, z, h * 0.06, h * 0.5, '#6b4d33', MAT.wood, { n: 6, top: h * 0.035, cap: false });
  const greens = tint || ['#4f7d36', '#5e8e3d', '#3f6d34'];
  const puffs = m.simple ? 2 : 5;
  for (let i = 0; i < puffs; i += 1) {
    const a = i * 2.399 + seed * 9;
    const q = i ? h * 0.17 : 0;
    m.ball(x + Math.cos(a) * q, h * (0.62 + (i % 3) * 0.1), z + Math.sin(a) * q, h * (i ? 0.19 : 0.27), greens[i % greens.length], MAT.leaf, { n: 9, squash: 0.86, sway: 0.35, seed });
  }
}

export function boulder(m, x, z, r, seed = 1, color = '#8d8b82') {
  const n = 7;
  const at = (i, t) => {
    const a = i / n * TAU; const k = r * (0.72 + hash(i % n, Math.round(t * 10), seed * 99) * 0.5);
    return [x + Math.cos(a) * k * Math.cos(t * 1.2), Math.sin(t * 1.35) * r * (0.85 + hash(i % n, 5, seed * 31) * 0.3), z + Math.sin(a) * k * Math.cos(t * 1.2)];
  };
  const top = [x, r * 1.02, z];
  for (let i = 0; i < n; i += 1) {
    m.quad(at(i + 1, 0), at(i, 0), at(i, 0.6), at(i + 1, 0.6), color, MAT.mountain, { seed: 1 });
    m.tri(at(i + 1, 0.6), at(i, 0.6), top, color, MAT.mountain, { seed: 1 });
  }
}

function crop(m, x, z, w, d, rows, color, height = 0.06) {
  for (let i = 0; i < rows; i += 1) {
    const rz = z - d / 2 + (i + 0.5) * d / rows;
    m.box(x, 0, rz, w, 0.025, d / rows * 0.62, '#6a4a2c', MAT.plain, { top: 0.9 });
    m.detail(() => {
      const n = Math.round(w / 0.05);
      for (let k = 0; k < n; k += 1) m.lathe(x - w / 2 + (k + 0.5) * w / n, 0.02, rz, [[0.018, 0], [0.024, height * 0.5], [0, height * (0.8 + hash(k, i) * 0.5)]], 5, color, MAT.leaf, { sway: 3, seed: hash(k, i, 3) });
    });
  }
}

function pool(m, x, z, r, rim = STONE, y = 0.05) {
  m.lathe(x, 0, z, [[r + 0.05, 0], [r + 0.05, y + 0.03], [r, y + 0.03], [r, y]], 18, rim, MAT.stone, { smooth: false });
  m.disc(x, y, z, r, '#2f9fa8', MAT.pond, 18);
}

const MODELS = {
  home(m) {
    // Maison-coquille : une spirale habitée, adossée à un corps de logis.
    m.lathe(-0.14, 0, 0.06, [[0.23, 0], [0.23, 0.05], [0.205, 0.05], [0.2, 0.2]], 16, PLASTER, MAT.plain);
    m.dome(-0.14, 0.2, 0.06, 0.245, 0.24, TEAL, MAT.roof, 18);
    m.detail(() => {
      for (let i = 0; i < 8; i += 1) {
        const a = i / 8 * TAU;
        m.beam([-0.14 + Math.cos(a) * 0.247, 0.205, 0.06 + Math.sin(a) * 0.247], [-0.14 + Math.cos(a) * 0.12, 0.415, 0.06 + Math.sin(a) * 0.12], 0.01, '#d5c79a', MAT.plain);
      }
      m.ball(-0.14, 0.45, 0.06, 0.03, GOLD, MAT.metal);
      m.lathe(-0.14, 0, 0.27, [[0.07, 0], [0.07, 0.11], [0, 0.16]], 10, '#6d3f28', MAT.wood);
      windowAt(m, -0.28, 0.09, 0.2, 0, 0.055, 0.075);
    });
    house(m, 0.19, -0.1, 0.36, 0.34, 0.24, { roof: TERRACOTTA });
    fence(m, 0.05, 0.4, 0.42, 0.4);
    fence(m, 0.42, 0.4, 0.42, 0.14);
    m.detail(() => { for (let i = 0; i < 4; i += 1) m.ball(0.14 + i * 0.07, 0.03, 0.3, 0.03, ['#c65b52', '#e2b84d', '#7fae55', '#8f6cae'][i], MAT.leaf, { n: 6 }); });
  },
  farm(m) {
    crop(m, -0.17, 0.12, 0.5, 0.56, 6, '#b6b04a', 0.085);
    house(m, 0.24, -0.27, 0.3, 0.26, 0.2, { roof: '#9b4634', wall: '#a86a4a', chimney: false });
    m.lathe(0.3, 0, 0.2, [[0.1, 0], [0.085, 0.36], [0, 0.36]], 10, PLASTER, MAT.plain);
    m.cone(0.3, 0.36, 0.2, 0.115, 0.12, TERRACOTTA);
    for (let i = 0; i < 4; i += 1) {
      const a = i * TAU / 4 + 0.4;
      m.beam([0.3, 0.33, 0.32], [0.3 + Math.cos(a) * 0.24, 0.33 + Math.sin(a) * 0.24, 0.32], 0.008);
      m.quad([0.3 + Math.cos(a) * 0.05, 0.33 + Math.sin(a) * 0.05, 0.322], [0.3 + Math.cos(a) * 0.23, 0.33 + Math.sin(a) * 0.23, 0.322], [0.3 + Math.cos(a + 0.25) * 0.23, 0.33 + Math.sin(a + 0.25) * 0.23, 0.322], [0.3 + Math.cos(a + 0.9) * 0.06, 0.33 + Math.sin(a + 0.9) * 0.06, 0.322], '#efe4c8', MAT.cloth);
    }
    m.detail(() => { for (const [x, z] of [[0.02, -0.34], [-0.1, -0.31]]) m.lathe(x, 0, z, [[0.055, 0], [0.06, 0.05], [0, 0.11]], 9, '#d3ab4e', MAT.leaf); });
    fence(m, -0.44, 0.43, 0.1, 0.43);
    fence(m, -0.44, -0.18, -0.44, 0.43);
  },
  lumberCamp(m) {
    [[-0.3, -0.28, 0.62], [-0.05, -0.34, 0.74], [-0.36, 0.02, 0.5], [0.3, -0.33, 0.56]].forEach(([x, z, h], i) => pine(m, x, z, h, i / 4));
    house(m, 0.2, -0.02, 0.32, 0.24, 0.17, { roof: '#6d5136', wall: '#8a6240' });
    for (let row = 0; row < 3; row += 1) for (let i = 0; i < 4 - row; i += 1) {
      m.beam([-0.32, 0.035 + row * 0.055, 0.2 + i * 0.065 + row * 0.032], [0.05, 0.035 + row * 0.055, 0.2 + i * 0.065 + row * 0.032], 0.032, '#8d6238', MAT.wood, 7);
      m.disc(0.05, 0, 0, 0.001, TIMBER);
    }
    m.detail(() => {
      m.beam([0.18, 0.1, 0.3], [0.4, 0.1, 0.3], 0.02);
      m.ring(0.3, 0.12, 0.3, 0.055, 0.008, '#c4ccd0', MAT.metal, 12);
      crate(m, 0.36, 0.18);
    });
  },
  well(m) {
    pool(m, 0, 0, 0.19, STONE, 0.12);
    for (const s of [-1, 1]) m.box(s * 0.22, 0, 0, 0.04, 0.42, 0.04, TIMBER, MAT.wood);
    m.beam([-0.23, 0.36, 0], [0.23, 0.36, 0], 0.022);
    m.gable(0, 0.42, 0, 0.5, 0.17, 0.32, TEAL);
    m.detail(() => {
      m.beam([0, 0.36, 0], [0, 0.2, 0], 0.004, '#cdb98a');
      m.lathe(0, 0.15, 0, [[0.03, 0], [0.04, 0.06]], 8, '#83562f', MAT.wood);
      for (let i = 0; i < 9; i += 1) m.disc(Math.cos(i * 0.7) * 0.34, 0.006, Math.sin(i * 0.7) * 0.34, 0.06, '#b3aa95', MAT.stone, 7);
      for (const [x, z] of [[0.36, 0.3], [-0.34, 0.33], [-0.37, -0.3]]) m.ball(x, 0.05, z, 0.075, '#4d8a45', MAT.leaf, { n: 7, sway: 0.3 });
    });
  },
  watchtower(m) {
    m.lathe(0, 0, 0, [[0.27, 0], [0.24, 0.07], [0.19, 0.12], [0.165, 0.62], [0.24, 0.7], [0.24, 0.76], [0, 0.76]], 14, STONE, MAT.stone);
    for (let i = 0; i < 6; i += 1) m.box(Math.cos(i * TAU / 6) * 0.2, 0.76, Math.sin(i * TAU / 6) * 0.2, 0.03, 0.18, 0.03, TIMBER, MAT.wood);
    m.cone(0, 0.93, 0, 0.29, 0.28, TERRACOTTA);
    m.cylinder(0, 0.76, 0, 0.05, 0.05, '#3c3a38', MAT.metal, { n: 8 });
    m.lathe(0, 0.81, 0, [[0.04, 0], [0.05, 0.03], [0, 0.1]], 7, '#ffb45a', MAT.glow, { sway: 2 });
    door(m, 0, 0.25, 0, 0.11, 0.17);
    windowAt(m, 0.18, 0.34, 0, 1, 0.045, 0.09);
    windowAt(m, 0, 0.44, 0.18, 0, 0.045, 0.09);
    banner(m, 0, 1.2, 0);
    crate(m, 0.33, 0.24);
    barrel(m, 0.34, 0.1);
  },
  quarry(m) {
    m.lathe(0, 0, 0, [[0.46, 0], [0.44, 0.03], [0.34, 0.03], [0.32, 0.008], [0, 0.008]], 9, '#8d8576', MAT.mountain, { smooth: false });
    [[-0.26, -0.24, 0.24], [0.02, -0.32, 0.19], [0.3, -0.24, 0.15], [-0.37, 0.05, 0.12]].forEach(([x, z, r], i) => boulder(m, x, z, r, i + 1, '#9a9384'));
    for (const [x, y, z, s] of [[-0.05, 0, 0.12, 0.13], [0.1, 0, 0.17, 0.12], [0.02, 0.12, 0.14, 0.11], [-0.2, 0, 0.24, 0.1]]) m.box(x, y, z, s * 1.2, s * 0.9, s, '#bcb29b', MAT.stone);
    m.beam([0.3, 0, 0.1], [0.3, 0.52, 0.1], 0.024);
    m.beam([0.36, 0.42, 0.1], [0, 0.6, 0.12], 0.016);
    m.detail(() => {
      m.beam([0.3, 0.52, 0.1], [0, 0.6, 0.12], 0.005, '#cdb98a');
      m.beam([0, 0.6, 0.12], [0.02, 0.23, 0.14], 0.004, '#cdb98a');
      m.box(0.3, 0, 0.32, 0.16, 0.08, 0.1, '#6c5138', MAT.wood);
      barrel(m, 0.16, 0.36);
    });
  },
  market(m) {
    m.disc(0, 0.006, 0, 0.46, '#c3b596', MAT.stone, 18);
    const tents = [[-0.2, -0.18, '#c4473c'], [0.22, -0.2, '#e0a83e'], [0.02, 0.2, '#2f8a86']];
    for (const [x, z, color] of tents) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.beam([x + sx * 0.15, 0, z + sz * 0.13], [x + sx * 0.15, 0.24, z + sz * 0.13], 0.01);
      const top = [x, 0.4, z];
      const n = 8;
      for (let i = 0; i < n; i += 1) {
        const p = (k) => { const a = (k + 0.5) / n * TAU; return [x + Math.cos(a) * 0.24, 0.23, z + Math.sin(a) * 0.21]; };
        const c = i % 2 ? '#f1e6cb' : color;
        m.tri(p(i + 1), p(i), top, c, MAT.cloth);
        m.detail(() => { const q = (v) => [v[0], 0.19, v[2]]; m.quad(q(p(i + 1)), q(p(i)), p(i), p(i + 1), c, MAT.cloth); });
      }
      m.box(x, 0, z + 0.04, 0.24, 0.09, 0.1, '#8a6240', MAT.wood);
      m.detail(() => { for (let k = 0; k < 6; k += 1) m.ball(x - 0.09 + (k % 3) * 0.09, 0.105, z + 0.01 + Math.floor(k / 3) * 0.05, 0.022, ['#d8604a', '#e3b84a', '#7fb04e'][k % 3], MAT.plain, { n: 6 }); });
    }
    crate(m, -0.36, 0.2); crate(m, -0.36, 0.3, 0.06); barrel(m, 0.38, 0.22); barrel(m, 0.4, 0.32);
    banner(m, 0, 0.38, 0.2, '#e0a83e', 0.1);
  },
  harbor(m) {
    pool(m, 0.08, 0.1, 0.32, '#8d8576', 0.03);
    m.box(-0.33, 0, 0.08, 0.2, 0.07, 0.72, '#8a6240', MAT.wood);
    m.box(-0.08, 0.05, 0.1, 0.36, 0.022, 0.1, '#9a7044', MAT.wood);
    house(m, 0.16, -0.32, 0.46, 0.22, 0.2, { roof: SLATE, wall: '#c9b48c' });
    m.at(0.14, 0.05, 0.18, 0.5, 0.42, () => boatHull(m, '#7b4d2d', '#f1e6cb'));
    m.beam([-0.33, 0.07, -0.18], [-0.33, 0.5, -0.18], 0.02);
    m.beam([-0.36, 0.44, -0.2], [-0.06, 0.52, -0.02], 0.014);
    m.detail(() => m.beam([-0.06, 0.52, -0.02], [-0.06, 0.3, -0.02], 0.004, '#cdb98a'));
    crate(m, -0.34, 0.2, 0.09, 0.07); barrel(m, -0.3, 0.33, 0.07); crate(m, -0.36, 0.02, 0.07, 0.07);
  },
  palisade(m) {
    for (let i = 0; i < 11; i += 1) {
      const x = -0.45 + i * 0.09; const h = 0.34 + hash(i, 4) * 0.06;
      if (i === 5) continue;
      m.lathe(x, 0, 0, [[0.042, 0], [0.038, h], [0, h + 0.09]], 7, i % 2 ? '#7d5a38' : '#8b6640', MAT.wood);
    }
    for (const y of [0.12, 0.27]) m.beam([-0.46, y, 0.045], [0.46, y, 0.045], 0.014);
    for (const s of [-1, 1]) m.box(s * 0.11, 0, -0.02, 0.05, 0.56, 0.05, TIMBER, MAT.wood);
    m.gable(0, 0.55, -0.02, 0.34, 0.11, 0.18, '#6d5136');
    m.detail(() => {
      for (let i = 0; i < 9; i += 1) m.ball(-0.42 + i * 0.105, 0.05 + hash(i, 8) * 0.24, 0.055, 0.045, i % 2 ? '#4d8a45' : '#62994b', MAT.leaf, { n: 6, sway: 0.3 });
      m.beam([-0.3, 0, -0.3], [-0.3, 0.3, 0], 0.012); m.beam([0.3, 0, -0.3], [0.3, 0.3, 0], 0.012);
    });
  },
  healer(m) {
    house(m, -0.08, -0.12, 0.5, 0.36, 0.3, { roof: '#4a9a6d', wall: '#f3ecdb', floors: 1 });
    house(m, 0.24, 0.04, 0.24, 0.24, 0.2, { roof: '#5bab7c', wall: '#f3ecdb', chimney: false, turn: Math.PI / 2 });
    m.box(-0.08, 0.33, 0.075, 0.035, 0.11, 0.02, '#7fe0b4', MAT.glow);
    m.box(-0.08, 0.367, 0.075, 0.11, 0.035, 0.02, '#7fe0b4', MAT.glow);
    crop(m, -0.17, 0.32, 0.4, 0.18, 2, '#7cbf6a', 0.05);
    m.detail(() => { for (let i = 0; i < 6; i += 1) m.ball(0.12 + i * 0.05, 0.03, 0.36, 0.024, ['#e28fb0', '#f0e3a0', '#a88fd8'][i % 3], MAT.leaf, { n: 6 }); });
    oak(m, 0.36, -0.32, 0.4, 0.4, ['#6fae58', '#88c06a']);
  },
  workshop(m) {
    house(m, -0.08, -0.05, 0.56, 0.4, 0.28, { roof: SLATE, wall: '#a8644a', chimney: false });
    m.lathe(0.3, 0, -0.22, [[0.1, 0], [0.075, 0.5], [0.088, 0.54], [0.088, 0.58], [0, 0.58]], 10, '#8f5743', MAT.stone);
    m.box(0.29, 0, 0.12, 0.2, 0.17, 0.2, DARK_STONE, MAT.stone);
    m.box(0.29, 0.03, 0.225, 0.1, 0.08, 0.02, '#ff8a3a', MAT.glow);
    m.at(-0.12, 0.34, 0.22, 0, 1, () => {
      m.ring(0, 0, 0, 0.1, 0.018, '#c79a4b', MAT.metal, 16);
      m.detail(() => { for (let i = 0; i < 8; i += 1) { const a = i * TAU / 8; m.beam([Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0], [Math.cos(a) * 0.138, Math.sin(a) * 0.138, 0], 0.016, '#c79a4b', MAT.metal, 4); } });
      m.beam([-0.1, 0, 0], [0.1, 0, 0], 0.01, '#c79a4b', MAT.metal); m.beam([0, -0.1, 0], [0, 0.1, 0], 0.01, '#c79a4b', MAT.metal);
    });
    crate(m, -0.32, 0.3, 0.1); barrel(m, -0.18, 0.33); barrel(m, 0.05, 0.35);
  },
  ballista(m) {
    m.lathe(0, 0, 0, [[0.38, 0], [0.34, 0.12], [0.34, 0.2], [0, 0.2]], 8, STONE, MAT.stone, { smooth: false });
    crenels(m, 0, 0.2, 0, 0.52, 0.52);
    m.cylinder(0, 0.2, 0, 0.08, 0.13, TIMBER, MAT.wood, { n: 8 });
    m.at(0, 0.37, 0, -0.78, 1, () => {
      m.beam([-0.28, -0.04, 0], [0.3, 0.07, 0], 0.03);
      m.beam([0.16, 0.05, 0], [0.02, 0.05, 0.3], [0.024, 0.012]); m.beam([0.16, 0.05, 0], [0.02, 0.05, -0.3], [0.024, 0.012]);
      m.detail(() => { m.beam([0.02, 0.05, 0.3], [-0.2, 0.02, 0], 0.005, '#eadfbe'); m.beam([0.02, 0.05, -0.3], [-0.2, 0.02, 0], 0.005, '#eadfbe'); });
      m.beam([-0.2, 0.02, 0], [0.38, 0.13, 0], 0.012, '#d8d2c0', MAT.metal);
      m.lathe(0.38, 0.11, 0, [[0.03, 0], [0, 0.07]], 6, '#c4ccd0', MAT.metal);
    });
    banner(m, -0.26, 0.2, -0.26);
  },
  skyDock(m) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.beam([sx * 0.24, 0, sz * 0.24], [sx * 0.15, 0.7, sz * 0.15], 0.024);
    m.detail(() => { for (const y of [0.2, 0.42]) for (const s of [-1, 1]) { const q = 0.24 - y * 0.128; m.beam([-q, y, s * q], [q, y + 0.16, s * q], 0.01); m.beam([s * q, y, -q], [s * q, y + 0.16, q], 0.01); } });
    m.box(0, 0.7, 0, 0.56, 0.04, 0.46, '#8a6240', MAT.wood);
    m.box(-0.13, 0.74, -0.1, 0.2, 0.15, 0.18, PLASTER); m.gable(-0.13, 0.89, -0.1, 0.2, 0.09, 0.18, TERRACOTTA, PLASTER);
    m.at(0.1, 1.12, 0.04, 0.6, 0.46, () => airship(m));
    m.beam([0.24, 0.72, 0.12], [0.18, 1.0, 0.06], 0.005, '#cdb98a');
    house(m, 0, 0, 0.26, 0.26, 0.18, { roof: SLATE, chimney: false });
  },
  reservoir(m) {
    m.lathe(0, 0, 0, [[0.4, 0], [0.38, 0.05], [0.36, 0.3], [0.39, 0.32], [0.39, 0.36], [0.34, 0.36], [0.34, 0.31]], 20, STONE, MAT.stone);
    m.disc(0, 0.32, 0, 0.345, '#2f9fa8', MAT.pond, 20);
    m.detail(() => { for (let i = 0; i < 10; i += 1) { const a = i * TAU / 10; m.box(Math.cos(a) * 0.385, 0, Math.sin(a) * 0.385, 0.05, 0.34, 0.05, DARK_STONE, MAT.stone); } });
    m.lathe(0, 0.3, 0, [[0.05, 0], [0.04, 0.16], [0.1, 0.19], [0.1, 0.22], [0, 0.22]], 10, '#c9c0aa', MAT.stone);
    m.lathe(0, 0.5, 0, [[0.03, 0], [0.012, 0.13], [0, 0.15]], 7, '#d7fbff', MAT.fall);
    m.box(0.4, 0.1, 0.12, 0.12, 0.05, 0.1, DARK_STONE, MAT.stone);
    m.quad([0.462, 0, 0.16], [0.462, 0, 0.08], [0.462, 0.14, 0.08], [0.462, 0.14, 0.16], '#d7fbff', MAT.fall);
  },
  academy(m) {
    m.box(0, 0, 0, 0.8, 0.05, 0.7, '#cfc6b0', MAT.stone);
    m.box(0, 0.05, -0.05, 0.62, 0.3, 0.46, '#e4dac2');
    m.box(0, 0.35, -0.05, 0.68, 0.035, 0.52, '#cfc6b0', MAT.stone);
    m.cylinder(0, 0.385, -0.05, 0.21, 0.09, '#e4dac2', MAT.plain, { n: 18 });
    m.dome(0, 0.475, -0.05, 0.225, 0.21, '#3b6f9c', MAT.roof, 20);
    m.beam([0, 0.6, 0], [0.12, 0.79, 0.16], [0.035, 0.028], '#c79a4b', MAT.metal, 8);
    for (let i = 0; i < 6; i += 1) m.cylinder(-0.3 + i * 0.12, 0.05, 0.25, 0.022, 0.3, '#efe7d4', MAT.stone, { n: 8 });
    m.box(0, 0.35, 0.22, 0.7, 0.04, 0.1, '#cfc6b0', MAT.stone);
    for (const x of [-0.18, 0, 0.18]) windowAt(m, x, 0.13, 0.185, 0, 0.06, 0.15);
    for (const z of [-0.18, 0, 0.12]) windowAt(m, 0.315, 0.13, z, 1, 0.06, 0.15);
    m.detail(() => { for (const x of [-0.36, 0.36]) m.lathe(x, 0, 0.38, [[0.05, 0], [0.06, 0.1], [0, 0.24]], 8, '#3f7a45', MAT.leaf); });
  },
  temple(m) {
    m.box(0, 0, 0, 0.86, 0.05, 0.72, '#cfc6b0', MAT.stone); m.box(0, 0.05, 0, 0.76, 0.05, 0.62, '#d9d1bd', MAT.stone);
    m.box(0, 0.1, -0.03, 0.46, 0.32, 0.36, '#e4dac2');
    for (let i = 0; i < 5; i += 1) for (const z of [-0.26, 0.26]) m.lathe(-0.31 + i * 0.155, 0.1, z, [[0.034, 0], [0.026, 0.03], [0.023, 0.28], [0.036, 0.32], [0, 0.32]], 9, '#f1ead8', MAT.stone);
    m.box(0, 0.42, 0, 0.76, 0.045, 0.62, '#d9d1bd', MAT.stone);
    m.gable(0, 0.465, 0, 0.74, 0.17, 0.6, '#7a68a8', '#e4dac2');
    m.ball(0, 0.75, 0, 0.055, '#b7a6ff', MAT.glow, { n: 10 });
    m.box(0, 0.13, 0.155, 0.1, 0.2, 0.02, '#b7a6ff', MAT.glow);
    m.detail(() => { for (const x of [-0.38, 0.38]) { m.cylinder(x, 0.05, 0.33, 0.03, 0.09, DARK_STONE, MAT.stone, { n: 7 }); m.lathe(x, 0.14, 0.33, [[0.025, 0], [0, 0.07]], 6, '#ffb45a', MAT.glow, { sway: 2 }); } });
  },
  aerie(m) {
    m.lathe(0, 0, 0, [[0.36, 0], [0.25, 0.14], [0.2, 0.34], [0.15, 0.5], [0.17, 0.66], [0.1, 0.78], [0, 0.82]], 8, '#8d8576', MAT.mountain, { smooth: false });
    for (const [a, y, r] of [[0.6, 0.3, 0.3], [2.6, 0.5, 0.27], [4.7, 0.66, 0.24]]) {
      const x = Math.cos(a) * r * 0.75; const z = Math.sin(a) * r * 0.75;
      m.cylinder(x, y, z, 0.13, 0.025, '#8a6240', MAT.wood, { n: 10 });
      m.lathe(x, y + 0.025, z, [[0.09, 0], [0.11, 0.05], [0.07, 0.035], [0, 0.02]], 9, '#a88752', MAT.wood);
      m.beam([x, y, z], [Math.cos(a) * 0.12, y - 0.16, Math.sin(a) * 0.12], 0.014);
      m.detail(() => m.ball(x, y + 0.07, z, 0.03, '#f3ecdb', MAT.plain, { n: 7, squash: 1.3 }));
    }
    banner(m, 0, 0.8, 0, '#3b6f9c');
  },
  stoneWall(m) {
    m.box(0, 0, 0, 0.94, 0.36, 0.2, STONE, MAT.stone, { top: 0.96 });
    crenels(m, 0, 0.36, 0, 0.9, 0.17, STONE, 0.11);
    for (const s of [-1, 1]) { tower(m, s * 0.36, 0, 0.14, 0.52, { roof: null }); m.detail(() => { for (let i = 0; i < 7; i += 1) m.box(s * 0.36 + Math.cos(i * TAU / 7) * 0.14, 0.52, Math.sin(i * TAU / 7) * 0.14, 0.05, 0.06, 0.05, STONE, MAT.stone); }); }
    m.box(0, 0, 0.1, 0.18, 0.25, 0.03, '#5e402a', MAT.wood);
    banner(m, 0.36, 0.52, 0);
  },
  greatMarket(m) {
    m.box(0, 0, 0, 0.9, 0.04, 0.86, '#c3b596', MAT.stone);
    m.box(0, 0.04, 0, 0.7, 0.3, 0.46, '#ead9b4');
    m.gable(0, 0.34, 0, 0.72, 0.24, 0.48, TERRACOTTA, '#ead9b4');
    for (const s of [-1, 1]) { m.cylinder(s * 0.33, 0.04, 0.27, 0.12, 0.34, '#ead9b4', MAT.plain, { n: 14 }); m.dome(s * 0.33, 0.38, 0.27, 0.135, 0.17, '#d39a3a', MAT.roof, 14); m.ball(s * 0.33, 0.57, 0.27, 0.022, GOLD, MAT.metal); }
    for (let i = 0; i < 4; i += 1) {
      const x = -0.15 + i * 0.1;
      m.quad([x - 0.05, 0.17, 0.4], [x + 0.05, 0.17, 0.4], [x + 0.05, 0.25, 0.235], [x - 0.05, 0.25, 0.235], i % 2 ? '#f1e6cb' : '#c4473c', MAT.cloth);
    }
    for (const x of [-0.2, 0, 0.2]) windowAt(m, x, 0.1, 0.235, 0, 0.09, 0.13);
    for (const z of [-0.12, 0.08]) windowAt(m, 0.355, 0.12, z, 1, 0.08, 0.13);
    crate(m, -0.12, 0.38); barrel(m, 0.1, 0.38); crate(m, 0.02, 0.4, 0.06);
    banner(m, 0, 0.57, 0, '#e0a83e');
  },
  worldRoot(m) {
    m.lathe(0, 0, 0, [[0.2, 0], [0.12, 0.12], [0.095, 0.4], [0.12, 0.62]], 10, '#6e4f63', MAT.wood);
    for (let i = 0; i < 7; i += 1) {
      const a = i * TAU / 7 + 0.3;
      m.beam([Math.cos(a) * 0.1, 0.16, Math.sin(a) * 0.1], [Math.cos(a) * 0.43, 0, Math.sin(a) * 0.43], [0.045, 0.014], '#6e4f63');
      const y = 0.72 + (i % 3) * 0.09;
      m.beam([0, 0.5, 0], [Math.cos(a) * 0.26, y, Math.sin(a) * 0.26], [0.04, 0.015], '#6e4f63');
      m.ball(Math.cos(a) * 0.27, y + 0.05, Math.sin(a) * 0.27, 0.16, i % 2 ? '#9a7bd0' : '#7f63bf', MAT.leaf, { n: 10, squash: 0.8, sway: 0.25, seed: i / 7 });
      m.detail(() => m.ball(Math.cos(a) * 0.32, y - 0.1, Math.sin(a) * 0.32, 0.018, '#c9f5e0', MAT.glow, { n: 6 }));
    }
    m.ball(0, 0.98, 0, 0.22, '#ab8ce0', MAT.leaf, { n: 12, squash: 0.8, sway: 0.25 });
  },
  citadel(m) {
    m.box(0, 0, 0, 0.92, 0.07, 0.92, DARK_STONE, MAT.stone, { top: 0.96 });
    m.box(0, 0.07, 0, 0.7, 0.36, 0.7, STONE, MAT.stone, { top: 0.97 });
    crenels(m, 0, 0.43, 0, 0.66, 0.66);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) tower(m, sx * 0.34, sz * 0.34, 0.11, 0.64, { cap: 0.26 });
    m.box(0, 0.43, -0.03, 0.34, 0.42, 0.34, '#b7ae9b', MAT.stone);
    m.hip(0, 0.85, -0.03, 0.34, 0.26, 0.34, SLATE);
    crenels(m, 0, 0.85, -0.03, 0.36, 0.36);
    for (const y of [0.5, 0.68]) { windowAt(m, -0.07, y, 0.145, 0, 0.05, 0.1); windowAt(m, 0.07, y, 0.145, 0, 0.05, 0.1); windowAt(m, 0.175, y, -0.03, 1, 0.05, 0.1); }
    m.box(0, 0.07, 0.35, 0.17, 0.22, 0.03, '#5e402a', MAT.wood);
    banner(m, 0, 1.1, -0.03, '#b8413a', 0.2);
  },
  stormCannon(m) {
    m.lathe(0, 0, 0, [[0.4, 0], [0.36, 0.1], [0.27, 0.14], [0.22, 0.4], [0.28, 0.44], [0, 0.44]], 8, '#66717a', MAT.stone, { smooth: false });
    m.at(0, 0.56, 0, -0.78, 1, () => {
      m.ball(0, 0, 0, 0.14, '#8a97a0', MAT.metal, { n: 12 });
      m.beam([0, 0, 0], [0.44, 0.2, 0], [0.075, 0.055], '#74818b', MAT.metal, 10);
      m.beam([0.42, 0.19, 0], [0.5, 0.227, 0], [0.05, 0.02], '#8fe9ff', MAT.glow, 8);
      m.detail(() => { for (const t of [0.35, 0.55, 0.75]) m.beam([0.44 * t, 0.2 * t, 0], [0.44 * t + 0.03, 0.2 * t + 0.014, 0], 0.085, '#c79a4b', MAT.metal, 10); });
    });
    for (let i = 0; i < 3; i += 1) { const a = i * TAU / 3 + 0.5; m.lathe(Math.cos(a) * 0.31, 0.08, Math.sin(a) * 0.31, [[0.05, 0], [0.035, 0.2], [0, 0.32]], 5, '#8fe9ff', MAT.glow, { smooth: false }); }
  },
  grandSanctuary(m) {
    for (let i = 0; i < 4; i += 1) m.cylinder(0, i * 0.13, 0, 0.45 - i * 0.095, 0.13, i % 2 ? '#d9d1bd' : '#cfc6b0', MAT.stone, { n: 16, top: 0.43 - i * 0.095 });
    m.detail(() => { for (let i = 0; i < 12; i += 1) { const a = i * TAU / 12; m.lathe(Math.cos(a) * 0.35, 0.13, Math.sin(a) * 0.35, [[0.02, 0], [0.02, 0.13], [0, 0.17]], 6, '#efe7d4', MAT.stone); windowAt(m, 0, 0.3, 0.27, 0, 0.05, 0.07); } });
    m.lathe(0, 0.52, 0, [[0.15, 0], [0.12, 0.2], [0.17, 0.24], [0.1, 0.36], [0.03, 0.66], [0, 0.72]], 12, '#7a68a8', MAT.roof);
    m.ball(0, 1.27, 0, 0.05, '#d9c8ff', MAT.glow);
    for (let i = 0; i < 4; i += 1) { const a = i * TAU / 4 + 0.78; m.lathe(Math.cos(a) * 0.41, 0, Math.sin(a) * 0.41, [[0.045, 0], [0.03, 0.4], [0, 0.54]], 6, '#b7a6ff', MAT.glow, { smooth: false }); }
  },
  worldGate(m) {
    m.box(0, 0, 0, 0.9, 0.07, 0.5, DARK_STONE, MAT.stone, { top: 0.95 }); m.box(0, 0.07, 0, 0.6, 0.06, 0.34, STONE, MAT.stone);
    m.ring(0, 0.56, 0, 0.38, 0.055, '#8f8a96', MAT.stone, 28);
    m.ring(0, 0.56, 0, 0.32, 0.018, GOLD, MAT.metal, 28);
    m.at(0, 0.56, 0, 0, 1, () => {
      const n = m.sides(28);
      for (let i = 0; i < n; i += 1) {
        const p = (k) => [Math.cos(k / n * TAU) * 0.31, Math.sin(k / n * TAU) * 0.31, 0];
        m.tri([0, 0, 0.01], p(i), p(i + 1), '#7fe9e0', MAT.fall); m.tri([0, 0, -0.01], p(i + 1), p(i), '#7fe9e0', MAT.fall);
      }
      m.detail(() => { for (let i = 0; i < 8; i += 1) { const a = i * TAU / 8; m.box(Math.cos(a) * 0.38, Math.sin(a) * 0.38 - 0.025, 0.05, 0.05, 0.05, 0.03, '#8fe9ff', MAT.glow); } });
    });
    for (const s of [-1, 1]) m.lathe(s * 0.4, 0.07, 0.16, [[0.035, 0], [0.028, 0.24], [0, 0.32]], 6, '#8fe9ff', MAT.glow, { smooth: false });
  },
};

export const BUILDING_IDS = Object.keys(MODELS);

export function boatHull(m, wood, sail, { red = false } = {}) {
  const rib = [[-0.5, 0.17, 0.2], [-0.25, 0.19, 0.15], [0.05, 0.19, 0.15], [0.32, 0.12, 0.19], [0.56, 0.01, 0.3]];
  for (let i = 1; i < rib.length; i += 1) {
    const [x0, w0, h0] = rib[i - 1]; const [x1, w1, h1] = rib[i];
    for (const s of [1, -1]) {
      const a = [x0, h0, s * w0]; const b = [x1, h1, s * w1]; const c = [x1, -0.08, s * w1 * 0.35]; const d = [x0, -0.08, s * w0 * 0.45];
      if (s > 0) m.quad(d, c, b, a, wood, MAT.wood); else m.quad(c, d, a, b, wood, MAT.wood);
    }
    m.quad([x0, h0 - 0.04, w0], [x1, h1 - 0.04, w1], [x1, h1 - 0.04, -w1], [x0, h0 - 0.04, -w0], '#a3794b', MAT.wood);
    m.beam([x0, h0, w0], [x1, h1, w1], 0.014, '#3f2a1b'); m.beam([x0, h0, -w0], [x1, h1, -w1], 0.014, '#3f2a1b');
  }
  m.quad([-0.5, -0.08, -0.08], [-0.5, -0.08, 0.08], [-0.5, 0.2, 0.17], [-0.5, 0.2, -0.17], wood, MAT.wood);
  m.beam([0, 0.1, 0], [0, 1.02, 0], [0.022, 0.012]);
  const n = 5;
  for (let i = 0; i < n; i += 1) {
    const p = (k, y) => { const t = k / n * 2 - 1; return [0.03 + (1 - t * t) * 0.14, y, t * (0.34 - (y > 0.6 ? 0.08 : 0))]; };
    const color = red && i % 2 ? '#8c2f2b' : sail;
    m.quad(p(i, 0.36), p(i + 1, 0.36), p(i + 1, 0.92), p(i, 0.92), color, MAT.cloth); m.quad(p(i + 1, 0.36), p(i, 0.36), p(i, 0.92), p(i + 1, 0.92), color, MAT.cloth);
  }
  banner(m, 0, 0.94, 0, red ? '#1d1a1d' : TEAL, 0.14);
}

export function airship(m, { hull = '#c98a55', band = '#8a4f3a', fins = TEAL } = {}) {
  const profile = [];
  for (let i = 0; i <= 8; i += 1) { const t = i / 8; profile.push([Math.sin(t * Math.PI) ** 0.7 * 0.3, t * 1.4 - 0.7]); }
  profile[0][0] = 0; profile[8][0] = 0;
  const n = m.sides(14);
  for (let s = 1; s < profile.length; s += 1) for (let i = 0; i < n; i += 1) {
    const p = (k, [r, x]) => [x, Math.cos(k / n * TAU) * r, Math.sin(k / n * TAU) * r];
    const norm = (k) => [0, Math.cos(k / n * TAU), Math.sin(k / n * TAU)];
    const [a, b] = [profile[s - 1], profile[s]]; const color = i % 2 ? hull : band;
    m.tri(p(i, a), p(i, b), p(i + 1, b), color, MAT.cloth, { normals: [norm(i), norm(i), norm(i + 1)] });
    m.tri(p(i, a), p(i + 1, b), p(i + 1, a), color, MAT.cloth, { normals: [norm(i), norm(i + 1), norm(i + 1)] });
  }
  m.box(0, -0.5, 0, 0.46, 0.13, 0.15, '#6c4a2e', MAT.wood, { bottom: true });
  for (const x of [-0.18, 0.18]) for (const z of [-0.06, 0.06]) m.beam([x, -0.38, z], [x, -0.24, z * 2], 0.007, '#cdb98a');
  for (const [y, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) m.box(-0.62, y * 0.18 - 0.09 * Math.abs(z) + (y ? -0.09 : 0.08), z * 0.18, 0.22, y ? 0.2 : 0.02, z ? 0.2 : 0.02, fins, MAT.cloth, { bottom: true });
}

const RAIDERS = {
  skiff: (m) => boatHull(m, '#4b3325', '#c85442', { red: true }),
  rammer(m) {
    m.at(0, 0, 0, 0, 1.18, () => boatHull(m, '#3d3631', '#6d2f2c', { red: true }));
    m.beam([0.5, 0.08, 0], [1.02, 0.02, 0], [0.09, 0.02], '#b9b2a2', MAT.metal, 7);
    for (const s of [-1, 1]) for (const x of [-0.3, 0, 0.26]) m.lathe(x, 0.14, s * 0.24, [[0.05, 0], [0, 0.14]], 5, '#c9c1ae', MAT.metal);
  },
  abyssSpawn(m) {
    for (let i = 0; i < 6; i += 1) {
      const x = 0.32 - i * 0.24;
      m.ball(x, Math.sin(i * 1.5) * 0.1 - 0.02, 0, 0.22 - i * 0.025, i % 2 ? '#24425c' : '#2d5069', MAT.skin, { n: 10 });
      m.lathe(x, 0.14 + Math.sin(i * 1.5) * 0.1, 0, [[0.05, 0], [0, 0.2 - i * 0.02]], 5, '#7fd3d0', MAT.glow);
    }
    m.beam([0.36, 0.05, 0], [0.6, 0.62, 0], [0.17, 0.12], '#2d5069', MAT.skin, 10);
    m.ball(0.68, 0.7, 0, 0.17, '#33597a', MAT.skin, { n: 10, squash: 0.8 }); m.lathe(0.86, 0.6, 0, [[0.1, 0], [0, 0.14]], 7, '#33597a', MAT.skin);
    for (const s of [-1, 1]) { m.ball(0.8, 0.76, s * 0.1, 0.035, '#ffd34d', MAT.glow, { n: 7 }); m.beam([0.6, 0.8, s * 0.07], [0.44, 1.06, s * 0.14], [0.035, 0.005], '#d8d2c0', MAT.plain); }
  },
  glider(m) {
    m.beam([-0.5, 0, 0], [0.5, 0.03, 0], [0.03, 0.05], '#6c4a2e', MAT.wood, 7);
    for (const s of [-1, 1]) {
      const w = [[0.24, 0.05, s * 0.04], [-0.2, 0.05, s * 0.04], [-0.36, 0.17, s * 0.82], [0.02, 0.17, s * 0.8]];
      m.quad(...w, '#c85442', MAT.cloth); m.quad(...[...w].reverse(), '#8c2f2b', MAT.cloth);
      const q = [[-0.36, 0.04, 0], [-0.52, 0.04, 0], [-0.58, 0.1, s * 0.24], [-0.46, 0.1, s * 0.24]];
      m.quad(...q, '#e0a83e', MAT.cloth); m.quad(...[...q].reverse(), '#e0a83e', MAT.cloth);
    }
    m.box(0.05, -0.12, 0, 0.13, 0.11, 0.09, '#3d3631', MAT.wood, { bottom: true });
  },
  bomber(m) {
    m.at(0, 0.1, 0, 0, 1.1, () => airship(m, { hull: '#7a3230', band: '#4d2a2a', fins: '#e0a83e' }));
    for (const x of [-0.14, 0, 0.14]) m.ball(x, -0.5, 0, 0.055, '#2b2a2c', MAT.metal, { n: 8 });
  },
  stormRay(m) {
    m.ball(0.06, 0, 0, 0.24, '#4a3a78', MAT.skin, { n: 12, squash: 0.5 });
    for (const s of [-1, 1]) {
      const top = [[0.36, 0.05, s * 0.05], [-0.3, 0.05, s * 0.05], [-0.34, 0.1, s * 0.52], [-0.1, 0.22, s * 0.98], [0.16, 0.12, s * 0.5]];
      for (let i = 1; i < 4; i += 1) { m.tri(top[0], top[i], top[i + 1], '#5a4892', MAT.skin); m.tri(top[0], top[i + 1], top[i], '#a596d6', MAT.skin); }
      m.beam([0.2, 0.09, s * 0.14], [-0.12, 0.22, s * 0.9], 0.013, '#8fe9ff', MAT.glow);
      m.ball(0.3, 0.06, s * 0.13, 0.028, '#8fe9ff', MAT.glow, { n: 6 });
    }
    m.beam([-0.24, 0.02, 0], [-0.98, 0.12, 0], [0.05, 0.006], '#4a3a78', MAT.skin, 6);
  },
};

export const RAIDER_IDS = Object.keys(RAIDERS);

const SUBURB_ROOFS = [TERRACOTTA, '#8f4a37', TEAL, SLATE, '#a4703a', '#6e5a80'];
const SUBURB_WALLS = ['#e2d4b5', '#cdb998', '#d9cfc0', '#c49a78', '#bfb39b'];

// style 0 : maisons ; 1 : immeubles ; 2 : tours.
function suburb(m, style, variant) {
  const pick = (list, k) => list[Math.floor(hash(variant, k, style) * list.length)];
  const plots = [[-0.24, -0.24], [0.22, -0.26], [-0.25, 0.2], [0.24, 0.2]];
  plots.forEach(([x, z], k) => {
    const r = hash(variant + 3, k, style + 5);
    if (r > 0.93) { oak(m, x, z, 0.36, r); return; }
    const roof = pick(SUBURB_ROOFS, k); const wall = pick(SUBURB_WALLS, k + 9);
    const w = 0.3 + r * 0.1; const d = 0.28 + hash(variant, k, 77) * 0.08;
    if (style === 0) house(m, x, z, w, d, 0.17 + r * 0.08, { roof, wall, chimney: k % 2 === 0, turn: k % 2 ? Math.PI / 2 : 0 });
    else if (style === 1) house(m, x, z, w, d, 0.36 + r * 0.2, { roof, wall, floors: 2 + Math.round(r), chimney: k % 2 === 0, turn: k % 2 ? Math.PI / 2 : 0 });
    else {
      const h = 0.6 + r * 0.62; const round = hash(variant, k, 31) > 0.6;
      if (round) { tower(m, x, z, 0.14, h, { roof, cap: 0.24, color: wall }); return; }
      m.box(x, 0, z, w * 0.94, 0.06, d, DARK_STONE, MAT.stone); m.box(x, 0.06, z, w * 0.86, h - 0.06, d * 0.88, wall);
      m.detail(() => m.box(x, h * 0.55, z, w * 0.92, 0.022, d * 0.94, DARK_STONE, MAT.stone));
      m.box(x, h, z, w * 0.92, 0.03, d * 0.94, DARK_STONE, MAT.stone);
      if (r > 0.5) m.hip(x, h + 0.03, z, w * 0.8, 0.17, d * 0.8, roof); else m.dome(x, h + 0.03, z, d * 0.38, 0.15, roof, MAT.roof, 10);
      for (let y = 0.13; y < h - 0.1; y += 0.13) { windowAt(m, x - 0.07, y, z + d * 0.44 + 0.004, 0, 0.045, 0.065); windowAt(m, x + 0.07, y, z + d * 0.44 + 0.004, 0, 0.045, 0.065); windowAt(m, x + w * 0.43 + 0.004, y, z - 0.05, 1, 0.045, 0.065); windowAt(m, x + w * 0.43 + 0.004, y, z + 0.06, 1, 0.045, 0.065); }
    }
  });
}

function prop(m, terrain, variant) {
  const r = (k) => hash(variant * 7 + 1, k, terrain.length);
  if (terrain === 'forest') {
    for (let i = 0; i < (m.simple ? 4 : 6); i += 1) {
      const x = (r(i) - 0.5) * 0.8; const z = (r(i + 20) - 0.5) * 0.8;
      if (r(i + 40) > 0.4) pine(m, x, z, 0.42 + r(i + 60) * 0.34, r(i)); else oak(m, x, z, 0.4 + r(i + 60) * 0.18, r(i));
    }
  } else if (terrain === 'rock') {
    for (let i = 0; i < 4; i += 1) boulder(m, (r(i) - 0.5) * 0.66, (r(i + 20) - 0.5) * 0.66, 0.07 + r(i + 40) * 0.12, i + variant);
  } else if (terrain === 'ridge') {
    boulder(m, -0.1, -0.08, 0.3, variant + 2, '#7f7b70'); boulder(m, 0.2, 0.12, 0.2, variant + 4, '#8d887a'); pine(m, -0.3, 0.26, 0.4, r(4));
  } else if (terrain === 'spring') {
    m.lathe(0, 0, 0, [[0.4, 0], [0.37, 0.035], [0.3, 0.012]], 14, '#8d8b7a', MAT.mountain); m.disc(0, 0.016, 0, 0.33, '#2aa3a6', MAT.pond, 16);
    m.detail(() => { for (let i = 0; i < 7; i += 1) { const a = r(i) * TAU; m.lathe(Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36, [[0.012, 0], [0.01, 0.13], [0, 0.2]], 4, '#6fa04a', MAT.leaf, { sway: 3 }); } boulder(m, 0.32, -0.18, 0.07, 2); });
  } else if (terrain === 'fertile') {
    m.detail(() => { for (let i = 0; i < 9; i += 1) m.lathe((r(i) - 0.5) * 0.85, 0, (r(i + 20) - 0.5) * 0.85, [[0.02, 0], [0.026, 0.04], [0, 0.11]], 5, i % 2 ? '#a7a344' : '#7f9a3e', MAT.leaf, { sway: 3, seed: r(i) }); });
  } else {
    m.detail(() => {
      for (let i = 0; i < 8; i += 1) m.lathe((r(i) - 0.5) * 0.9, 0, (r(i + 20) - 0.5) * 0.9, [[0.022, 0], [0.012, 0.05], [0, 0.09 + r(i) * 0.05]], 4, i % 3 ? '#4f7332' : '#65873c', MAT.leaf, { sway: 3, seed: r(i) });
      if (variant < 3) for (let i = 0; i < 4; i += 1) m.ball((r(i + 50) - 0.5) * 0.8, 0.05, (r(i + 60) - 0.5) * 0.8, 0.017, ['#f3d96b', '#e98fa6', '#f7f3e4'][i % 3], MAT.plain, { n: 5 });
    });
    if (variant === 4) oak(m, 0.12, -0.1, 0.44, 0.5);
  }
}

const cache = new Map();
function model(key, simple, draw) {
  const name = `${key}|${simple}`;
  if (!cache.has(name)) { const m = new Mesh(simple); draw(m); cache.set(name, m); }
  return cache.get(name);
}

export const buildingModel = (id, simple = false) => model(id, simple, MODELS[id]);
export const suburbModel = (style, variant, simple = false) => model(`suburb${style}|${variant}`, simple, (m) => suburb(m, style, variant));
export const propModel = (terrain, variant, simple = false) => model(`prop${terrain}|${variant}`, simple, (m) => prop(m, terrain, variant));
export const raiderModel = (id) => model(`raider${id}`, false, RAIDERS[id]);
export const boatModel = () => model('boat', false, (m) => boatHull(m, '#7b4d2d', '#f4ead0'));
export const airshipModel = () => model('airship', false, (m) => airship(m));
export const crownModel = () => model('crown', false, (m) => { m.lathe(0, 0, 0, [[0.1, 0], [0.11, 0.05]], 10, '#f1c765', MAT.glow); for (let i = 0; i < 5; i += 1) m.lathe(Math.cos(i * TAU / 5) * 0.1, 0.05, Math.sin(i * TAU / 5) * 0.1, [[0.025, 0], [0, 0.09]], 4, '#f1c765', MAT.glow); });
export const personModel = () => model('person', false, (m) => { m.lathe(0, 0, 0, [[0.03, 0], [0.034, 0.02], [0.018, 0.085], [0, 0.09]], 7, '#ffffff', MAT.cloth); m.ball(0, 0.102, 0, 0.019, '#dcb78e', MAT.plain, { n: 6 }); });
export const birdModel = () => model('bird', false, (m) => { for (const s of [-1, 1]) { m.tri([0.08, 0, 0], [-0.08, 0, 0], [-0.02, 0.05, s * 0.32], '#f7fbf0', MAT.cloth, { sway: [0, 0, 1] }); m.tri([-0.08, 0, 0], [0.08, 0, 0], [-0.02, 0.05, s * 0.32], '#d5dcd6', MAT.cloth, { sway: [0, 0, 1] }); } });
// Bâtiment meurtri : gravats au sol, échafaudage et bâche en attendant la réparation.
export const wreckModel = () => model('wreck', false, (m) => {
  for (let i = 0; i < 9; i += 1) { const a = i * 2.4; m.at(Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38, a, 1, () => boulder(m, 0, 0, 0.035 + hash(i, 4) * 0.045, i, i % 2 ? '#7b7468' : '#5b554d')); }
  for (const [x, z] of [[-0.4, 0.4], [0.4, 0.4], [0.4, -0.05]]) m.cylinder(x, 0, z, 0.014, 0.5, '#8a663b', MAT.wood, { n: 5 });
  for (const y of [0.24, 0.46]) { m.beam([-0.45, y, 0.4], [0.45, y, 0.4], 0.014, '#8f6a3e'); m.beam([0.4, y, 0.45], [0.4, y, -0.1], 0.012, '#8f6a3e'); m.box(0, y, 0.37, 0.82, 0.012, 0.07, '#94713f', MAT.wood); }
  m.beam([-0.4, 0, 0.4], [0.4, 0.46, 0.4], 0.01, '#8a663b');
  m.beam([-0.32, 0.05, -0.2], [0.1, 0.42, 0.1], 0.028, '#2c241e');
});
// Rang : fanions dorés aux coins de la case.
export const rankModel = (level) => model(`rank${level}`, false, (m) => { for (let i = 1; i < level; i += 1) { banner(m, i === 1 ? 0.42 : -0.42, 0, 0.42, '#f1c765', 0.17); m.cylinder(i === 1 ? 0.42 : -0.42, 0, 0.42, 0.03, 0.03, GOLD, MAT.metal, { n: 8 }); } });
