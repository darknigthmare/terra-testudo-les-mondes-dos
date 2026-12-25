// Effets vivants du monde 3D : tirs, explosions, naufrages, écume et brume des cascades.
// Lit le combat et les évènements de BattleFx ; ne modifie jamais la partie.
export const KIND = { smoke: 0, fire: 1, spray: 2, spark: 3, ring: 4, foam: 5, glow: 6 };
export const FLOATS = 16;
const LIMIT = 900;
// Tirs ennemis : boulet, bombe, venin des abysses, foudre.
const SHOTS = { ball: [1, 0.6, 0.22], bomb: [1, 0.38, 0.12], venom: [0.4, 1, 0.3], spark: [0.6, 0.6, 1] };
const KILL_DELAY = 0.2;
const SINK = 5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const spread = () => Math.random() * 2 - 1;

export class Effects {
  constructor() {
    this.data = new Float32Array(LIMIT * FLOATS);
    this.clear();
  }

  clear() {
    this.parts = [];
    this.wrecks = [];
    this.shots = new Map();
    this.shield = 0;
    this.surge = [0, 0];
    this.clocks = {};
  }

  add(kind, x, y, z, size, life, more) {
    if (this.parts.length < LIMIT * 1.2) this.parts.push({ kind, x, y, z, size, life, age: 0, vx: 0, vy: 0, vz: 0, gravity: 0, drag: 0, grow: 0, alpha: 1, tint: [1, 1, 1], seed: Math.random(), streak: 0, ...more });
  }

  // Vrai `rate` fois par seconde, quel que soit le rythme des images.
  every(key, rate, delta) {
    const due = (this.clocks[key] || 0) + delta * rate;
    this.clocks[key] = due % 1;
    return Math.min(3, Math.floor(due));
  }

  smoke(x, y, z, s, count, tint = [0.1, 0.085, 0.08], life = 2.4) {
    for (let i = 0; i < count; i += 1) this.add(KIND.smoke, x + spread() * s * 0.4, y + spread() * s * 0.25, z + spread() * s * 0.4, s * (0.35 + Math.random() * 0.4), life * (0.6 + Math.random() * 0.7), { vx: spread() * s * 0.3 + s * 0.12, vy: s * (0.35 + Math.random() * 0.5), vz: spread() * s * 0.3, drag: 0.7, grow: s * 0.55, alpha: 0.8, tint });
  }

  splash(x, z, sea, s, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2; const pace = s * (0.3 + Math.random() * 0.8);
      this.add(KIND.spray, x + Math.cos(angle) * s * 0.2, sea + s * 0.08, z + Math.sin(angle) * s * 0.2, s * (0.13 + Math.random() * 0.22), 0.8 + Math.random() * 0.7, { vx: Math.cos(angle) * pace, vy: s * (1.1 + Math.random() * 1.7), vz: Math.sin(angle) * pace, gravity: s * 3.4, grow: s * 0.28, alpha: 0.85 });
    }
    this.add(KIND.ring, x, sea, z, s * 0.4, 1.5, { grow: s * 1.5, alpha: 0.9 });
  }

  sparks(x, y, z, s, count, tint = [1, 0.55, 0.18]) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2; const pace = s * (0.8 + Math.random() * 2);
      this.add(KIND.spark, x, y, z, s * 0.03, 0.4 + Math.random() * 0.7, { vx: Math.cos(angle) * pace, vy: s * (0.6 + Math.random() * 2), vz: Math.sin(angle) * pace, gravity: s * 3, tint, streak: 0.06 });
    }
  }

  explode(at, s, sea, { living = false } = {}) {
    const y = at.y + s * 0.3;
    if (!living) {
      this.add(KIND.glow, at.x, y, at.z, s * 1.3, 0.22, { tint: [0.8, 0.4, 0.12] });
      for (let i = 0; i < 12; i += 1) this.add(KIND.fire, at.x + spread() * s * 0.3, y + spread() * s * 0.2, at.z + spread() * s * 0.3, s * (0.25 + Math.random() * 0.35), 0.5 + Math.random() * 0.6, { vx: spread() * s * 0.9, vy: s * (0.3 + Math.random()), vz: spread() * s * 0.9, drag: 1.8, grow: s * 0.5 });
      this.smoke(at.x, y + s * 0.2, at.z, s, 12);
      this.sparks(at.x, y, at.z, s, 18);
    }
    if (!at.air) this.splash(at.x, at.z, sea, s * (living ? 1.3 : 1), living ? 26 : 14);
  }

  impact(at, s, sea, heavy) {
    const y = at.y + s * 0.35;
    this.add(KIND.glow, at.x, y, at.z, s * (heavy ? 0.8 : 0.42), 0.16, { tint: heavy ? [0.5, 0.85, 1] : [1, 0.75, 0.4] });
    this.sparks(at.x, y, at.z, s * 0.6, heavy ? 9 : 4);
    this.smoke(at.x, y, at.z, s * 0.45, heavy ? 4 : 1, [0.4, 0.37, 0.34], 0.9);
    if (heavy && !at.air) this.splash(at.x, at.z, sea, s * 0.6, 7);
  }

  // Un tir ennemi touche la carapace, ou s'écrase sur le dôme du repli.
  strike({ to, shot, heavy }) {
    const s = to.size * (heavy ? 1.5 : 1);
    const tint = to.guarded ? [0.35, 1, 0.8] : SHOTS[shot];
    this.add(KIND.glow, to.x, to.y, to.z, s * (to.guarded ? 2.2 : 1.6), to.guarded ? 0.4 : 0.2, { tint });
    this.sparks(to.x, to.y, to.z, s, heavy ? 14 : 8, tint);
    if (to.guarded) return;
    if (shot === 'ball' || shot === 'bomb') for (let i = 0; i < (heavy ? 7 : 4); i += 1) this.add(KIND.fire, to.x + spread() * s * 0.2, to.y + s * 0.15, to.z + spread() * s * 0.2, s * (0.3 + Math.random() * 0.3), 0.4 + Math.random() * 0.4, { vx: spread() * s * 0.8, vy: s * (0.5 + Math.random()), vz: spread() * s * 0.8, drag: 1.8, grow: s * 0.5 });
    this.smoke(to.x, to.y + s * 0.2, to.z, s * 0.9, heavy ? 6 : 3, shot === 'venom' ? [0.12, 0.3, 0.08] : [0.2, 0.18, 0.16], 1.5);
  }

  // `place(enemy)` : position actuelle ; `muzzle(x, y)` : bouche de tir au-dessus d'une case.
  update({ delta, R, sea, combat, events, wave, place, muzzle, struck, falls = [], burning = [], built = [], raining = 0 }) {
    this.surge = wave ? [1.5 + wave.age * 1.05, Math.sin(Math.min(1, wave.age / 1.1) * Math.PI) ** 0.7] : [0, 0];
    this.shield = delta ? lerp(this.shield, combat?.shellTime > 0 ? 1 : 0, 1 - Math.exp(-delta * 5)) : Number(combat?.shellTime > 0);
    this.track(combat, { delta, R, sea, place, muzzle, struck });
    if (!delta) return;
    for (const { enemy, killed, breached } of events) {
      if (!killed && !breached) continue;
      const at = this.last?.get(enemy.uid);
      if (at) this.wrecks.push({ id: enemy.id, at, captain: enemy.captain, living: enemy.id === 'abyssSpawn' || enemy.id === 'stormRay', breached, age: breached ? 0 : -KILL_DELAY, blown: false, height: at.y });
    }
    if (combat) for (const enemy of combat.enemies) {
      const at = this.last.get(enemy.uid);
      if (!at || at.air || enemy.hp <= 0) continue;
      for (let i = this.every(`wake${enemy.uid}`, 5, delta); i > 0; i -= 1) this.add(KIND.foam, at.x - at.dx * at.size * 0.8, sea, at.z - at.dz * at.size * 0.8, at.size * 0.3, 2, { grow: at.size * 0.32, alpha: 0.75 });
    }
    this.charge(combat, delta, sea, struck);
    for (const wreck of this.wrecks) this.sink(wreck, delta, sea);
    this.wrecks = this.wrecks.filter((wreck) => wreck.age < SINK);
    if (this.surge[1] > 0.1) for (let i = this.every('surge', 90, delta) * 3; i > 0; i -= 1) {
      const angle = Math.random() * Math.PI * 2; const reach = this.surge[0] * R;
      this.add(KIND.spray, Math.cos(angle) * reach, sea + R * 0.07, Math.sin(angle) * reach, R * 0.035, 0.8, { vx: Math.cos(angle) * R * 0.7, vy: R * 0.3 * Math.random(), vz: Math.sin(angle) * R * 0.7, gravity: R * 0.5, grow: R * 0.05, alpha: 0.75 });
    }
    // Brume au pied des chutes.
    falls.forEach((fall, k) => {
      for (let i = this.every(`fall${k}`, 9, delta); i > 0; i -= 1) this.add(KIND.spray, fall.x + spread() * R * fall.w, fall.y + R * 0.006, fall.z + spread() * R * fall.w, R * 0.02, 1.9, { vx: spread() * R * 0.012 + fall.dx * R * 0.02, vy: R * (0.014 + Math.random() * 0.02), vz: spread() * R * 0.012 + fall.dz * R * 0.02, grow: R * 0.03, alpha: 0.5 });
    });
    burning.forEach(({ x, z }, k) => {
      for (let i = this.every(`burn${k}`, 5, delta); i > 0; i -= 1) {
        // Après le raid, le feu est éteint mais les ruines fument encore.
        if (combat) this.add(KIND.fire, x + spread() * 0.2, 0.45, z + spread() * 0.2, 0.14, 0.6, { vy: 0.5, grow: 0.05, alpha: raining ? 0.4 : 1 });
        this.smoke(x, combat ? 0.75 : 0.5, z, combat ? 0.5 : 0.24, 1, combat ? undefined : [0.3, 0.29, 0.28]);
      }
    });
    // Poussière de chantier : un bâtiment vient de sortir de terre ou d'être réparé.
    for (const { x, z } of built) {
      for (let i = 0; i < 14; i += 1) { const a = i / 14 * Math.PI * 2; this.add(KIND.smoke, x + Math.cos(a) * 0.4, 0.08, z + Math.sin(a) * 0.4, 0.14, 0.9 + Math.random() * 0.4, { vx: Math.cos(a) * 0.7, vy: 0.16, vz: Math.sin(a) * 0.7, drag: 2.4, grow: 0.3, alpha: 0.55, tint: [0.78, 0.7, 0.56] }); }
      this.sparks(x, 0.5, z, 0.5, 9, [1, 0.82, 0.4]);
    }
    for (const p of this.parts) {
      p.age += delta;
      if (p.age <= 0) continue;
      const slow = Math.exp(-p.drag * delta);
      p.vx *= slow; p.vz *= slow; p.vy = p.vy * slow - p.gravity * delta;
      p.x += p.vx * delta; p.y += p.vy * delta; p.z += p.vz * delta;
      p.size += p.grow * delta;
    }
    this.parts = this.parts.filter((p) => p.age < p.life).slice(-LIMIT);
  }

  track(combat, { delta, R, sea, place, muzzle, struck }) {
    if (!combat) { this.shots.clear(); return; }
    if (this.combatId !== combat.id) { this.combatId = combat.id; this.last = new Map(); }
    for (const enemy of combat.enemies) if (enemy.hp > 0 && !enemy.breached) this.last.set(enemy.uid, place(enemy));
    const live = new Set();
    for (const shot of combat.projectiles) {
      let mine = this.shots.get(shot.id);
      const foe = shot.fromId && this.last.get(shot.fromId);
      const to = shot.fromId ? mine?.to || (foe && struck(foe, combat.shellTime > 0)) : this.last.get(shot.targetId);
      if (!to) continue;
      live.add(shot.id);
      if (!mine) {
        const from = foe ? { x: foe.x + foe.dx * foe.size * 0.5, y: foe.y + foe.size * 0.4, z: foe.z + foe.dz * foe.size * 0.5 } : muzzle(shot.fromX, shot.fromY);
        mine = { from, to, heavy: shot.heavy, shot: shot.shot, tint: SHOTS[shot.shot] || (shot.heavy ? [0.45, 0.85, 1] : [1, 0.7, 0.3]), arc: Math.hypot(to.x - from.x, to.z - from.z) * 0.17 };
        this.shots.set(shot.id, mine);
        if (delta && this.parts.length < LIMIT * 0.7) {
          const s = R * (shot.heavy ? 0.05 : 0.026);
          this.add(KIND.glow, from.x, from.y, from.z, s * 3, 0.13, { tint: SHOTS[shot.shot] || [1, 0.75, 0.4] });
          this.smoke(from.x, from.y, from.z, s * 1.6, shot.heavy ? 3 : 1, [0.6, 0.57, 0.52], 0.8);
          for (let i = 1; i < (shot.heavy ? 12 : 6); i += 1) {
            const t = i / (shot.heavy ? 12 : 6);
            const p = this.path(mine, t);
            this.add(KIND.smoke, p.x, p.y, p.z, s * 0.35, 0.75, { age: -t * shot.duration, grow: s * 0.7, vy: s * 0.3, alpha: 0.4, tint: [0.75, 0.75, 0.72] });
          }
        }
      }
      mine.to = to;
      mine.t = clamp(shot.age / shot.duration, 0, 1);
    }
    for (const [id, shot] of this.shots) {
      if (live.has(id)) continue;
      this.shots.delete(id);
      if (delta && shot.shot) this.strike(shot);
      else if (delta) this.impact(shot.to, shot.to.size, sea, shot.heavy);
    }
  }

  // Salve du capitaine : l'énergie converge vers la proue, puis part d'un bloc.
  charge(combat, delta, sea, struck) {
    this.primed ||= new Set();
    for (const enemy of combat?.enemies || []) {
      const at = this.last.get(enemy.uid);
      if (!at || !enemy.captain) continue;
      const nose = { x: at.x + at.dx * at.size * 0.55, y: at.y + at.size * 0.42, z: at.z + at.dz * at.size * 0.55 };
      if (enemy.hp > 0 && enemy.salvo > 0) {
        this.primed.add(enemy.uid);
        const force = 1 - clamp(enemy.salvo / 3.6, 0, 1);
        for (let i = this.every(`charge${enemy.uid}`, 26, delta); i > 0; i -= 1) {
          const a = Math.random() * Math.PI * 2; const b = spread(); const r = at.size * 0.9;
          const [dx, dy, dz] = [Math.cos(a) * r, b * r * 0.7, Math.sin(a) * r];
          this.add(KIND.spark, nose.x + dx, nose.y + dy, nose.z + dz, at.size * 0.028, 0.45, { vx: -dx * 2.1, vy: -dy * 2.1, vz: -dz * 2.1, streak: 0.09, tint: [1, 0.72, 0.25] });
          this.add(KIND.glow, nose.x, nose.y, nose.z, at.size * (0.3 + force * 0.75) * (0.85 + Math.random() * 0.3), 0.12, { tint: [1, 0.5 + force * 0.3, 0.16 + force * 0.3], alpha: 0.6 });
        }
        if (!at.air && this.every(`swirl${enemy.uid}`, 1.4, delta)) this.add(KIND.ring, at.x, sea, at.z, at.size * 1.5, 0.9, { grow: -at.size * 1.2, alpha: 0.7 });
      } else if (this.primed.delete(enemy.uid) && enemy.salvo === 'done') {
        const guarded = combat.shellTime > 0;
        this.add(KIND.glow, nose.x, nose.y, nose.z, at.size * 2.6, 0.24, { tint: [1, 0.72, 0.35] });
        this.smoke(nose.x, nose.y, nose.z, at.size * 0.9, 7, [0.6, 0.57, 0.52], 1.4);
        for (let i = 0; i < 5; i += 1) this.strike({ to: struck(at, guarded), shot: 'ball', heavy: true });
        if (guarded) this.impact(at, at.size, sea, true);
      }
    }
  }

  path({ from, to, arc }, t) {
    return { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y + to.size * 0.3, t) + Math.sin(t * Math.PI) * arc, z: lerp(from.z, to.z, t) };
  }

  sink(wreck, delta, sea) {
    const { at } = wreck;
    wreck.age += delta;
    if (wreck.age < 0) return;
    const s = at.size;
    if (!wreck.blown) {
      wreck.blown = true;
      this.explode(at, s * (wreck.captain ? 1.5 : 1.1), sea, wreck);
    }
    if (at.air && !wreck.wet) {
      // Chute en vrille : fumée derrière, gerbe à l'arrivée.
      wreck.fall = (wreck.fall || 0) + s * 2.6 * delta;
      wreck.height -= wreck.fall * delta;
      if (this.every(`trail${at.x}`, 22, delta)) this.smoke(at.x, wreck.height + s * 0.3, at.z, s * 0.5, 1);
      if (wreck.height <= sea) { wreck.wet = wreck.age; this.splash(at.x, at.z, sea, s * 1.2, 22); }
    } else if (wreck.age < SINK * 0.75) {
      if (this.every(`foam${at.x}`, 6, delta)) this.add(KIND.foam, at.x + spread() * s * 0.5, sea, at.z + spread() * s * 0.5, s * 0.25, 2.2, { grow: s * 0.3, alpha: 0.9 });
      if (!wreck.living && !at.air && wreck.age < 2.2 && this.every(`fire${at.x}`, 14, delta)) {
        this.add(KIND.fire, at.x + spread() * s * 0.4, at.y + s * 0.3 * (1 - wreck.age / 3), at.z + spread() * s * 0.4, s * 0.2, 0.6, { vy: s * 0.5, grow: s * 0.1 });
        this.smoke(at.x, at.y + s * 0.5, at.z, s * 0.6, 1);
      }
    }
  }

  // Morceaux à dessiner : une coque se brise en deux, une bête ou un planeur coule entier.
  pieces(wreck) {
    const { at } = wreck;
    const t = Math.max(0, wreck.age);
    if (at.air) {
      const down = wreck.wet ? (wreck.age - wreck.wet) * at.size * 0.5 : 0;
      return [{ cut: 0, x: at.x, y: wreck.height - down, z: at.z, turn: at.turn + t * 2.6, pitch: -Math.min(1, t) * 0.7, roll: t * 2.2 }];
    }
    const down = at.size * 1.5 * clamp((t - 0.35) / (SINK - 0.6), 0, 1) ** 1.6;
    if (wreck.living) return [{ cut: 0, x: at.x, y: at.y - down * 1.6, z: at.z, turn: at.turn, pitch: Math.min(0.9, t * 0.5), roll: at.roll + t * 0.3 }];
    const tilt = Math.min(1, t / 3.2) ** 0.8;
    return [1, -1].map((side) => ({ cut: side, x: at.x + at.dx * side * at.size * 0.22 * tilt, y: at.y - down, z: at.z + at.dz * side * at.size * 0.22 * tilt, turn: at.turn + side * tilt * 0.25, pitch: side * tilt * 0.85, roll: at.roll + side * tilt * 0.45 }));
  }

  // Tableau d'instances, du plus loin au plus proche.
  pack(eye, R) {
    const list = this.parts.filter((p) => p.age >= 0);
    for (const shot of this.shots.values()) {
      const s = R * (shot.heavy ? 0.03 : 0.016);
      const p = this.path(shot, shot.t); const q = this.path(shot, Math.max(0, shot.t - 0.16));
      const { tint } = shot;
      list.push({ kind: KIND.glow, ...p, size: s * 1.6, age: 0, life: 1, alpha: 1, seed: 0, tint, streak: 0 });
      list.push({ kind: KIND.spark, x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2, vx: (p.x - q.x) / 2, vy: (p.y - q.y) / 2, vz: (p.z - q.z) / 2, streak: 1, size: s * 0.6, age: 0, life: 1, alpha: 1, seed: 0, tint });
    }
    const far = (p) => (p.x - eye[0]) ** 2 + (p.y - eye[1]) ** 2 + (p.z - eye[2]) ** 2;
    for (const p of list) p.far = far(p);
    list.sort((a, b) => b.far - a.far);
    const count = Math.min(LIMIT, list.length);
    for (let i = 0; i < count; i += 1) {
      const p = list[list.length - count + i]; const k = p.streak || 0;
      this.data.set([p.x, p.y, p.z, p.size, (p.vx || 0) * k, (p.vy || 0) * k, (p.vz || 0) * k, p.kind, p.age / p.life, p.seed, p.alpha, 0, ...p.tint, 0], i * FLOATS);
    }
    return count;
  }
}
