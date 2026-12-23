// Décor des six eaux du Grand Tour. Unité : le rayon de la cité ; la tortue avance, le décor défile.
import { boulder, oak, pine } from './buildings.js';
import { creatureModel } from './creatures.js';
import { MAT, Mesh, hash } from './mesh.js';
import { HEADING, transform } from './world.js';

const TAU = Math.PI * 2;
const [C, S] = [Math.cos(HEADING), Math.sin(HEADING)];
// Longueur du couloir de décor : ce qui sort derrière la tortue revient devant elle.
const SPAN = 15;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Du repère de la tortue (avant, côté) à celui du monde.
export const ahead = (along, side) => ({ x: C * along + S * side, z: C * side - S * along });

function lantern(m, x, y, z, s = 1, color = '#ffd58a') {
  m.cylinder(x, y, z, 0.012 * s, 0.26 * s, '#4c3826', MAT.wood, { n: 5 });
  m.ball(x, y + 0.29 * s, z, 0.036 * s, color, MAT.glow, { n: 7 });
}

function palm(m, x, z, h, seed) {
  const lean = (hash(seed, 3) - 0.5) * 0.5;
  let from = [x, 0, z];
  for (let i = 1; i <= 5; i += 1) {
    const t = i / 5;
    const to = [x + lean * h * t * t, h * t, z + lean * 0.5 * h * t * t];
    m.beam(from, to, [0.022 * (1.3 - t * 0.5), 0.02 * (1.2 - t * 0.5)], i % 2 ? '#8a6b48' : '#7a5c3d', MAT.wood, 6);
    from = to;
  }
  for (let i = 0; i < 8; i += 1) {
    const a = i / 8 * TAU + seed; const reach = h * 0.52;
    const p = (r, drop, w) => [from[0] + Math.cos(a) * r - Math.sin(a) * w, from[1] + drop, from[2] + Math.sin(a) * r + Math.cos(a) * w];
    const color = i % 2 ? '#4f8a3a' : '#3f7634';
    for (const w of [-1, 1]) {
      const inner = [p(0, 0.01, 0), p(reach * 0.5, h * 0.09, 0), p(reach * 0.5, h * 0.05, w * h * 0.075)];
      const outer = [p(reach * 0.5, h * 0.09, 0), p(reach, -h * 0.13, 0), p(reach * 0.5, h * 0.05, w * h * 0.075)];
      for (const [q, r, s] of [inner, outer]) {
        m.tri(q, r, s, color, MAT.leaf, { sway: [0.1, 0.5, 0.5], seed: i / 8 });
        m.tri(r, q, s, color, MAT.leaf, { sway: [0.5, 0.1, 0.5], seed: i / 8 });
      }
    }
  }
}

const MODELS = {
  // Récif dérivant ; un sur deux porte un vieux fanal.
  reef(m, v) {
    for (let i = 0; i < 6; i += 1) m.at(Math.cos(i * 2.4 + v) * 0.42 * (i ? 1 : 0), -0.12, Math.sin(i * 2.4 + v) * 0.3, i, 1, () => boulder(m, 0, 0, i ? 0.2 + hash(i, v) * 0.14 : 0.42, i + v, '#7f8178'));
    if (v % 2) { m.lathe(0.02, 0.24, 0, [[0.09, 0], [0.065, 0.42]], 10, '#d9d3c0', MAT.stone); m.lathe(0.02, 0.66, 0, [[0.085, 0], [0.085, 0.03]], 10, '#6b4a34', MAT.wood); m.ball(0.02, 0.74, 0, 0.05, '#ffcf7a', MAT.glow, { n: 8 }); m.cone(0.02, 0.79, 0, 0.085, 0.1, '#a8483a', MAT.roof, 10); }
    else m.at(0.1, 0.2, 0.02, 0, 1, () => pine(m, 0, 0, 0.34, 0.4));
  },
  // Frondes dressées hors de l'eau et feuilles posées à plat.
  kelp(m, v) {
    for (let i = 0; i < 15; i += 1) {
      const x = (hash(i, v, 1) - 0.5) * 1.3; const z = (hash(i, v, 2) - 0.5) * 0.9; const h = 0.45 + hash(i, v, 3) * 0.75;
      const color = ['#5c7a2c', '#6f8f34', '#48682c', '#87923a'][i % 4]; const seed = hash(i, v);
      const bend = (t) => [x + Math.sin(t * 3 + i) * 0.07 * t, h * t - 0.1, z + Math.cos(t * 2.6 + i) * 0.07 * t];
      for (let k = 0; k < 7; k += 1) {
        const [t0, t1] = [k / 7, (k + 1) / 7]; const p = bend(t0); const q = bend(t1);
        const a = k * 1.9 + i; const w = 0.1 * (1 - t0 * 0.55); const d = [Math.cos(a) * w, Math.sin(a) * w];
        for (const s of [1, -1]) {
          const tip = [(p[0] + q[0]) / 2 + d[0] * s * 1.7, q[1] + 0.05, (p[2] + q[2]) / 2 + d[1] * s * 1.7];
          const sway = [t0 * 1.4, t1 * 1.4, t1 * 1.8];
          m.tri(p, q, tip, color, MAT.leaf, { sway, seed });
          m.tri(q, p, tip, color, MAT.leaf, { sway: [sway[1], sway[0], sway[2]], seed });
        }
      }
      if (i % 3 === 0) m.ball(...bend(1), 0.026, '#c9a94a', MAT.leaf, { n: 6, sway: 1.4, seed });
    }
    for (let i = 0; i < 9; i += 1) m.disc((hash(i, v, 7) - 0.5) * 2, 0.012, (hash(i, v, 8) - 0.5) * 1.4, 0.09 + hash(i, v, 9) * 0.1, i % 2 ? '#55752f' : '#6b8a37', MAT.plain, 9);
  },
  // Halte de pèlerins : radeau de nattes, tentes et lanternes.
  raft(m) {
    m.lathe(0, 0, 0, [[0.5, -0.05], [0.52, 0.03], [0, 0.04]], 12, '#8b7140', MAT.wood);
    for (let i = 0; i < 6; i += 1) lantern(m, Math.cos(i / 6 * TAU) * 0.46, 0.02, Math.sin(i / 6 * TAU) * 0.46, 1.1);
    for (const [x, z, color] of [[-0.15, 0.08, '#d8c08a'], [0.17, -0.12, '#86a99a']]) m.lathe(x, 0.04, z, [[0.17, 0], [0.15, 0.09], [0, 0.27]], 8, color, MAT.cloth);
    m.ball(0.12, 0.07, 0.2, 0.03, '#ffb45e', MAT.glow, { n: 6 });
  },
  // Orgues de basalte : un pavage d'hexagones, plus hauts au cœur.
  basalt(m, v) {
    const step = 0.13;
    for (let q = -5; q <= 5; q += 1) for (let r = -5; r <= 5; r += 1) {
      const x = step * Math.sqrt(3) * (q + r / 2); const z = step * 1.5 * r; const away = Math.hypot(x * 0.8, z * 1.15);
      if (away > 0.72) continue;
      const k = hash(q, r, v); const h = (1 - (away / 0.78) ** 1.4) * (0.5 + (v % 3) * 0.24) * (0.62 + k * 0.6) + 0.1;
      const color = ['#34383c', '#3f4347', '#2b2f33', '#4a4a48'][Math.floor(k * 4)];
      m.lathe(x, -0.14, z, [[step * 0.985, 0], [step * 0.97, h], [step * 0.86, h + 0.018], [0, h + 0.02]], 6, color, MAT.plain, { smooth: false });
      if (k > 0.8) m.disc(x, h - 0.115, z, step * 0.8, '#5c7040', MAT.plain, 6);
    }
    // Poste de guet des Clans de la Pince.
    if (v % 3 === 1) { m.cylinder(0, 0.46, 0, 0.1, 0.22, '#8d3b2c', MAT.stone, { n: 8 }); m.cone(0, 0.68, 0, 0.13, 0.13, '#5c2a22', MAT.roof, 8); m.ball(0, 0.6, 0.1, 0.03, '#ff9a4a', MAT.glow, { n: 6 }); }
  },
  atoll(m, v) {
    const sand = [[1.02, -0.12], [0.96, 0.02], [0.84, 0.07], [0.7, 0.035], [0.6, -0.05]];
    m.lathe(0, 0, 0, sand, 34, '#e4cf9a', MAT.plain);
    m.disc(0, 0.008, 0, 0.68, '#3fb8ae', MAT.pond, 28);
    for (let i = 0; i < 7; i += 1) { const a = i * 2.4 + v; const x = Math.cos(a) * 0.83; const z = Math.sin(a) * 0.83; m.at(x, 0.05, z, 0, 1, () => { if (i % 3) palm(m, 0, 0, 0.34 + hash(i, v) * 0.2, i + v); else boulder(m, 0, 0, 0.09, i + v, '#a59c86'); }); }
  },
  // Arche de l'Aube : piliers rompus, voûte gravée, dalles tombées.
  ruin(m, v) {
    boulder(m, 0, 0.05, 0.38, v + 2, '#8f8a78');
    m.lathe(0, 0, 0, [[0.72, -0.1], [0.68, 0.07], [0, 0.1]], 10, '#b7ae98', MAT.stone, { smooth: false });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i += 1) m.box(s * 0.36, 0.08 + i * 0.13, 0, 0.17 - i * 0.008, 0.125, 0.17, i % 2 ? '#c9c0a8' : '#b9af97', MAT.stone);
    for (let i = 0; i < 9; i += 1) { if (i === 6) continue; const a = (i + 0.5) / 9 * Math.PI; m.at(Math.cos(a) * 0.36, 0.6 + Math.sin(a) * 0.36, 0, 0, 1, () => m.box(0, -0.06, 0, 0.15, 0.13, 0.16, '#cfc6ae', MAT.stone)); }
    m.ring(0, 0.6, 0.09, 0.355, 0.012, '#7fe0d0', MAT.glow, 20, 0.2, Math.PI * 0.62);
    for (let i = 0; i < 4; i += 1) m.box(-0.5 + i * 0.31, 0.07, 0.42 - (i % 2) * 0.78, 0.13, 0.09, 0.1, '#a99f88', MAT.stone);
  },
  // Éclat d'île en l'air : herbe dessus, roche en pointe dessous.
  islet(m, v) {
    for (let i = 0; i < 9; i += 1) {
      const a = i * 2.4 + v; const off = i ? 0.17 + hash(i, v) * 0.14 : 0; const r = i ? 0.17 + hash(i, v, 2) * 0.1 : 0.4; const deep = i ? 0.28 + hash(i, v, 3) * 0.36 : 0.78;
      m.lathe(Math.cos(a) * off, 0, Math.sin(a) * off, [[0, -deep], [r * 0.3, -deep * 0.68], [r * 0.78, -deep * 0.3], [r, 0]], 7, ['#7c7466', '#6b6357', '#8a8172'][i % 3], MAT.plain, { smooth: false });
    }
    m.lathe(0, 0, 0, [[0.5, 0], [0.46, 0.06], [0.26, 0.11], [0, 0.13]], 13, '#6f9a48', MAT.plain);
    for (let i = 0; i < 5; i += 1) { const a = i * 2.4 + v; m.at(Math.cos(a) * 0.27, 0.07, Math.sin(a) * 0.27, a, 1, () => (i % 2 ? pine(m, 0, 0, 0.3, i / 5) : oak(m, 0, 0, 0.32, i / 5))); }
    for (let i = 0; i < 6; i += 1) { const a = i * 1.1 + v; m.beam([Math.cos(a) * 0.42, -0.08, Math.sin(a) * 0.42], [Math.cos(a) * 0.36, -0.42 - hash(i, v) * 0.2, Math.sin(a) * 0.36], [0.014, 0.004], '#4e6a34', MAT.wood, 4); }
    if (v % 2) lantern(m, 0.12, 0.11, 0.3, 1.2, '#bfe6ff');
  },
  // Côtes géantes, noircies : ce que les Fosses rendent parfois.
  ribs(m, v) {
    for (let i = 0; i < 5; i += 1) {
      const x = (i - 2) * 0.27; const h = 0.62 + Math.sin(i / 4 * Math.PI) * 0.45;
      for (const s of [-1, 1]) {
        let from = [x, -0.15, s * 0.32];
        for (let k = 1; k <= 6; k += 1) {
          const t = k / 6; if (i === v % 5 && s > 0 && k > 3) break;
          const to = [x + t * 0.08, h * t - 0.1, s * (0.32 + Math.sin(t * 2.4) * 0.15 - t * t * 0.2)];
          m.beam(from, to, [0.055 * (1.12 - t), 0.055 * (0.97 - t) + 0.004], '#6e7270', MAT.plain, 7);
          from = to;
        }
      }
    }
    for (let i = 0; i < 6; i += 1) m.ball(-0.6 + i * 0.24, 0.02 + hash(i, v) * 0.05, (hash(i, v, 2) - 0.5) * 0.5, 0.022, '#58d8e8', MAT.glow, { n: 6 });
  },
  jelly(m, v) {
    const [bell, core] = [['#5fd6e6', '#c9fbff'], ['#a77bf0', '#ead9ff'], ['#ffb46b', '#fff0c9']][v % 3];
    m.lathe(0, 0, 0, [[0.3, 0], [0.33, 0.05], [0.3, 0.16], [0.18, 0.26], [0, 0.3]], 14, bell, MAT.glow);
    m.ball(0, 0.1, 0, 0.11, core, MAT.glow, { n: 8 });
    for (let i = 0; i < 9; i += 1) { const a = i / 9 * TAU; m.beam([Math.cos(a) * 0.25, 0.01, Math.sin(a) * 0.25], [Math.cos(a) * 0.17, -0.55 - (i % 3) * 0.16, Math.sin(a) * 0.17], [0.012, 0.003], bell, MAT.glow, 4); }
  },
  // Un anneau du dos du Long Silence ; on n'en voit jamais davantage.
  coil(m) {
    m.ring(0, 0, 0, 0.62, 0.2, '#1c3438', MAT.skin, 26, 0.05, Math.PI - 0.05);
    for (let i = 1; i < 9; i += 1) { const a = i / 9 * Math.PI; const p = (r, q) => [Math.cos(q) * r, Math.sin(q) * r, 0]; m.tri(p(0.78, a - 0.12), p(0.78, a + 0.12), p(1.02, a - 0.16), '#2f5a58', MAT.skin); m.tri(p(0.78, a + 0.12), p(0.78, a - 0.12), p(1.02, a - 0.16), '#2f5a58', MAT.skin); }
  },
};

// [modèle, combien, taille, distance de côté min-max, hauteur min-max au-dessus de la mer]
const LAYOUT = {
  ecume: [['reef', 9, 0.34, 2.7, 6]],
  varech: [['kelp', 26, 0.62, 2.45, 6.2], ['raft', 4, 0.42, 2.6, 4]],
  atolls: [['atoll', 6, 0.72, 3.1, 6.4], ['ruin', 4, 0.6, 2.8, 5]],
  basalte: [['basalt', 15, 0.72, 2.7, 6.6]],
  courants: [['islet', 11, 0.62, 2.7, 6, 0.55, 1.7]],
  fosses: [['ribs', 5, 0.85, 2.9, 6], ['jelly', 16, 0.3, 2, 5, 0.06, 0.5]],
};
const VARIANTS = 6;

const ITEMS = Object.fromEntries(Object.entries(LAYOUT).map(([id, rows]) => [id, rows.flatMap(([model, count, size, from, to, low = 0, high = 0], row) => Array.from({ length: count }, (_, i) => {
  const k = (n) => hash(i, row, n + id.length * 7);
  // Côté caméra, seulement de petits éléments : rien ne doit masquer la cité.
  const near = i % 4 === 3;
  return {
    model, variant: i % VARIANTS, along: (i + k(1) * 0.7) / count * SPAN, side: near ? 2.55 + k(2) * 0.6 : -(from + (to - from) * k(2)),
    size: size * (0.7 + k(3) * 0.6) * (near ? 0.55 : 1), y: near ? low : low + (high - low) * k(4), turn: k(5) * TAU, air: low > 0.5,
  };
}))]));

// `mix` : liste de { id, amount } pendant une traversée ; `drift` : chemin parcouru, en rayons.
export function paintRegions(world, { mix, drift, time, night }) {
  const R = world.radius;
  // Hors de portée des neiges : la roche du large reste nue ou moussue.
  world.set({ uBase: R });
  const place = (model, variant, { along, side, y, size, turn, pitch = 0, roll = 0 }, make) => {
    const { x, z } = ahead(along * R, side * R);
    if (!world.visible(x, world.sea + y * R, z, size * R * 1.4)) return;
    world.set({ uModel: transform(x, world.sea + y * R, z, size * R, turn, pitch, roll) });
    world.draw(world.mesh(`region-${model}${variant}`, make || (() => { const m = new Mesh(); MODELS[model](m, variant); return m; })));
  };
  for (const { id, amount } of mix) {
    if (amount < 0.02) continue;
    for (const item of ITEMS[id]) {
      const along = (((item.along - drift) % SPAN) + SPAN) % SPAN - SPAN / 2;
      // Le décor sort de l'eau au loin et y replonge, sans jamais apparaître d'un coup.
      const shown = smooth(SPAN / 2, SPAN / 2 - 1.6, Math.abs(along)) * amount;
      if (shown < 0.02) continue;
      const jelly = item.model === 'jelly';
      const float = jelly ? Math.sin(time * 0.7 + item.turn * 3) * 0.06 : item.air ? Math.sin(time * 0.4 + item.turn * 3) * 0.05 : 0;
      place(item.model, item.variant, {
        ...item, along, y: item.air ? item.y + float - (1 - shown) * 0.8 : item.y + float - (1 - shown) * item.size * 1.2,
        size: item.size * (item.air || jelly ? shown : 0.6 + shown * 0.4) * (jelly ? 1 + Math.sin(time * 2.1 + item.turn * 5) * 0.07 : 1), turn: item.turn + (item.air ? time * 0.03 : 0),
      });
    }
    // Les vivants : ils ont leur propre route, plus rapide ou plus lente que la tortue.
    if (id === 'ecume') for (let i = 0; i < 2; i += 1) {
      const cycle = (time * 0.05 + i * 0.5) % 1; const up = Math.sin(cycle * Math.PI);
      if (up > 0.2) place('whale', 0, { along: 3.4 - cycle * 4 - i, side: -3.5 - i * 1.3, y: -0.34 + up * 0.36, size: 0.6 * amount, turn: HEADING, pitch: Math.cos(cycle * Math.PI) * 0.3 }, () => creatureModel('whale'));
    }
    if (id === 'courants') for (let i = 0; i < 4; i += 1) {
      const along = ((time * (0.16 + i * 0.02) + i * 3.4) % 11) - 5.5;
      place('manta', 0, { along, side: -1.9 - i * 0.75, y: 1.3 + (i % 3) * 0.28 + Math.sin(time * 0.6 + i) * 0.08, size: (0.4 + (i % 2) * 0.14) * amount * smooth(5.5, 4, Math.abs(along)), turn: HEADING + Math.sin(time * 0.2 + i) * 0.15, pitch: Math.sin(time * 0.8 + i) * 0.1, roll: Math.sin(time * 1.3 + i * 2) * 0.2 }, () => creatureModel('manta'));
    }
    // Le Long Silence : cinq anneaux glissent un moment entre deux eaux, puis plus rien.
    if (id === 'fosses') {
      const pass = (time % 70) / 26;
      if (pass < 1) for (let i = 0; i < 6; i += 1) {
        const along = 4.6 - pass * 9 + i * 0.95; const rise = Math.sin(pass * Math.PI) * Math.sin(time * 0.7 - i * 0.9);
        place('coil', 0, { along, side: -2.75, y: -0.62 + rise * 0.34, size: (0.95 - Math.abs(i - 2.5) * 0.11) * amount, turn: HEADING });
      }
    }
  }
  // Les méduses-lanternes suivent la tortue la nuit, dans toutes les eaux.
  if (night > 0.35) for (let i = 0; i < 9; i += 1) {
    const along = ((i * 1.31 + time * 0.03 + (i % 3) * 0.4) % 5.4) - 3.2;
    place('jelly', i % 3, { along, side: (i % 2 ? -1 : 1) * (1.85 + (i % 4) * 0.17), y: 0.02 + Math.sin(time * 0.8 + i * 1.7) * 0.05, size: 0.13 * smooth(0.35, 0.8, night) * (1 + Math.sin(time * 2 + i) * 0.08), turn: i });
  }
  world.set({ uBase: 0 });
}
