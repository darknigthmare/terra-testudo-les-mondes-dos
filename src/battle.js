// Mise en scène des raids : silhouettes, impacts et dégâts. Ce module lit le
// combat sans jamais le modifier ; la simulation reste dans state.js.
const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function shape(ctx, fill, points) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

function blob(ctx, fill, x, y, rx, ry, angle = 0) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
  ctx.fill();
}

function hull(ctx, dark, light, length, depth) {
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-length, -depth * 0.5);
  ctx.quadraticCurveTo(-length * 0.8, depth, -length * 0.3, depth);
  ctx.lineTo(length * 0.5, depth);
  ctx.quadraticCurveTo(length, depth * 0.5, length * 1.15, -depth * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = light;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-length, -depth * 0.5);
  ctx.quadraticCurveTo(0, depth * 0.1, length * 1.15, -depth * 0.7);
  ctx.stroke();
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-length * 0.8, depth * 0.35);
  ctx.quadraticCurveTo(0, depth * 0.7, length * 0.85, depth * 0.15);
  ctx.stroke();
}

function sail(ctx, x, top, bottom, reach, dark, light, sway) {
  ctx.strokeStyle = '#3a2a20';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x, bottom + 4);
  ctx.lineTo(x, top - 3);
  ctx.stroke();
  for (const [color, scale] of [[dark, 1], [light, 0.62]]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + 1, top);
    ctx.quadraticCurveTo(x + reach * scale + sway, (top + bottom) / 2, x + 1, bottom);
    ctx.closePath();
    ctx.fill();
  }
}

// Chaque assaillant regarde vers la droite ; l'appelant le retourne vers la carapace.
const PAINT = {
  skiff(ctx, time) {
    sail(ctx, -2, -29, -5, 19, '#8c2f2b', '#c85442', Math.sin(time * 2) * 1.5);
    hull(ctx, '#4b3325', '#a8794f', 20, 8);
    ctx.strokeStyle = '#7b5a3e';
    ctx.lineWidth = 1.3;
    for (let oar = -2; oar <= 2; oar += 1) {
      ctx.beginPath();
      ctx.moveTo(oar * 6, 2);
      ctx.lineTo(oar * 6 - 5 + Math.sin(time * 4) * 4, 13);
      ctx.stroke();
    }
  },
  rammer(ctx, time) {
    sail(ctx, -11, -31, -6, 16, '#3c3a48', '#6b6677', Math.sin(time * 1.6));
    sail(ctx, 5, -36, -6, 19, '#4b2b30', '#87474a', Math.sin(time * 1.6 + 1));
    hull(ctx, '#33302f', '#89857b', 25, 11);
    shape(ctx, '#b9b4a0', [[24, -5], [42, 2], [24, 7]]);
    shape(ctx, '#77736a', [[24, 1], [42, 2], [24, 7]]);
    for (let plate = -2; plate <= 2; plate += 1) blob(ctx, '#c4aa69', plate * 8, 2, 2.2, 2.2);
  },
  abyssSpawn(ctx, time) {
    // Un serpent en trois arches, tête dressée.
    for (let arch = 2; arch >= 0; arch -= 1) {
      const x = -30 + arch * 17;
      const y = Math.sin(time * 2.4 + arch) * 3;
      const height = 12 + arch * 4;
      ctx.lineCap = 'round';
      for (const [color, width, lift] of [['#1d2f45', 12, 0], ['#47708a', 5, -3]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width - (2 - arch) * 2;
        ctx.beginPath();
        ctx.moveTo(x - 8, 8);
        ctx.quadraticCurveTo(x, -height * 1.6 + y + lift, x + 8, 8);
        ctx.stroke();
      }
      shape(ctx, '#7fc0b6', [[x - 4, -height * 0.55 + y], [x + 1, -height * 1.25 + y], [x + 4, -height * 0.5 + y]]);
    }
    const nod = Math.sin(time * 2.4) * 2;
    ctx.strokeStyle = '#1d2f45';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(17, 9);
    ctx.quadraticCurveTo(17, -22, 27, -24 + nod);
    ctx.stroke();
    blob(ctx, '#26405a', 31, -25 + nod, 12, 8, 0.2);
    shape(ctx, '#e8e0c2', [[34, -20 + nod], [37, -14 + nod], [39, -20 + nod]]);
    shape(ctx, '#7fc0b6', [[24, -31 + nod], [17, -41 + nod], [30, -33 + nod]]);
    blob(ctx, '#ffd36b', 33, -28 + nod, 2.4, 2);
  },
  glider(ctx, time) {
    const flap = Math.sin(time * 2.2) * 3;
    shape(ctx, '#6d3a31', [[-6, 0], [-24, -21 - flap], [12, -5]]);
    shape(ctx, '#c4774e', [[14, -1], [-20, 15 + flap], [-8, 2]]);
    shape(ctx, '#e0a068', [[14, -1], [-20, 15 + flap], [2, 3]]);
    blob(ctx, '#3d2a22', 1, 0, 17, 4);
    shape(ctx, '#8c2f2b', [[-15, 0], [-27, -9], [-23, 2]]);
    blob(ctx, '#e8e0c2', 7, -4, 3, 3);
  },
  bomber(ctx, time) {
    blob(ctx, '#5a4032', 0, -13, 30, 15);
    blob(ctx, '#8d6446', -2, -17, 25, 9);
    blob(ctx, '#c99a68', -6, -21, 14, 4);
    ctx.strokeStyle = 'rgba(38,24,18,.6)';
    ctx.lineWidth = 1.2;
    for (const seam of [-0.55, 0, 0.55]) {
      ctx.beginPath();
      ctx.ellipse(seam * 30, -13, 5, 14, 0, 0, TAU);
      ctx.stroke();
    }
    shape(ctx, '#8c2f2b', [[-25, -13], [-41, -25], [-37, -3]]);
    for (const x of [-9, 9]) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x * 0.8, 8);
      ctx.stroke();
    }
    shape(ctx, '#3a2a22', [[-14, 7], [15, 7], [10, 16], [-10, 16]]);
    for (const x of [-6, 0, 6]) blob(ctx, '#ffcf73', x, 11, 1.5, 1.5);
    blob(ctx, 'rgba(230,236,226,.5)', -17, 11, 2, 7 * Math.abs(Math.sin(time * 14)) + 1);
  },
  stormRay(ctx, time) {
    const flap = Math.sin(time * 1.8) * 5;
    ctx.strokeStyle = '#433f6b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.quadraticCurveTo(-32, 6 + flap, -46, -3);
    ctx.stroke();
    shape(ctx, '#2f2f56', [[22, 0], [-5, -26 - flap], [-19, -2]]);
    shape(ctx, '#5a5690', [[22, 0], [-9, 22 + flap], [-19, 0]]);
    blob(ctx, '#48467c', 2, 0, 22, 8);
    blob(ctx, '#8b85c8', 0, -3, 14, 3);
    blob(ctx, '#fff1a8', 15, -3, 1.8, 1.8);
    ctx.strokeStyle = `rgba(190,226,255,${0.35 + 0.35 * Math.sin(time * 5)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-12, 4);
    ctx.lineTo(-5, 11);
    ctx.lineTo(-3, 6);
    ctx.lineTo(4, 14);
    ctx.stroke();
  },
};

export function drawRaider(ctx, enemy, { x, y, scale, time, facing }) {
  const size = scale * (enemy.captain ? 1.5 : 1);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  if (enemy.type === 'sea') {
    // Ligne d'eau et moustache d'étrave.
    blob(ctx, 'rgba(3,20,32,.4)', 0, 11, 31, 6);
    ctx.strokeStyle = 'rgba(233,255,248,.62)';
    ctx.lineWidth = 1.4;
    for (let ring = 0; ring < 2; ring += 1) {
      ctx.beginPath();
      ctx.ellipse(-facing * ring * 9, 11, 27 + ring * 6 + Math.sin(time * 3) * 1.5, 5 + ring * 1.5, 0, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }
  }
  ctx.scale(facing, 1);
  ctx.rotate(Math.sin(time * 1.7 + enemy.angle) * 0.05);
  PAINT[enemy.id]?.(ctx, time + enemy.angle);
  if (enemy.captain) {
    shape(ctx, '#f1d589', [[-7, -42], [-9, -53], [-3.5, -48], [0, -56], [3.5, -48], [9, -53], [7, -42]]);
  }
  ctx.restore();
}

// Effets éphémères, déduits des changements entre deux images. Rien n'est sauvegardé.
export class BattleFx {
  constructor() {
    this.clear();
  }

  clear() {
    this.events = [];
    this.combatId = null;
    this.known = new Map();
    this.sparks = [];
    this.numbers = [];
    this.wrecks = [];
    this.wave = null;
    this.trauma = 0;
    this.flash = 0;
    this.surgeCooldown = 0;
  }

  // Appelé une fois par image ; sans animation (delta nul), aucun effet n'est créé.
  update(combat, positions, delta, center) {
    this.events = [];
    if (!combat) {
      if (this.combatId) this.clear();
      return;
    }
    if (this.combatId !== combat.id) {
      this.clear();
      this.combatId = combat.id;
      this.surgeCooldown = combat.powers?.surge || 0;
    }
    const animated = delta > 0;
    if (animated && (combat.powers?.surge || 0) > this.surgeCooldown) this.wave = { age: 0 };
    this.surgeCooldown = combat.powers?.surge || 0;
    for (const enemy of combat.enemies) {
      const before = this.known.get(enemy.uid);
      // Un assaillant détruit n'est plus placé : on garde sa dernière position.
      const at = positions.get(enemy.uid) || before?.at;
      // Un coup fatal laisse des points de vie négatifs : sans plancher, l'ennemi exploserait à chaque image.
      const hp = Math.max(0, enemy.hp);
      if (before && at && animated && before.hp > hp) this.hit(enemy, at, before.hp - hp, center);
      this.known.set(enemy.uid, { hp, at });
    }
    this.trauma = Math.max(0, this.trauma - delta * 1.6);
    this.flash = Math.max(0, this.flash - delta * 2.4);
    for (const list of [this.sparks, this.numbers, this.wrecks]) {
      for (const item of list) {
        item.age += delta;
        item.x += (item.vx || 0) * delta;
        item.y += (item.vy || 0) * delta;
        if (item.gravity) item.vy += item.gravity * delta;
      }
    }
    this.sparks = this.sparks.filter((item) => item.age < item.life).slice(-160);
    this.numbers = this.numbers.filter((item) => item.age < item.life).slice(-24);
    this.wrecks = this.wrecks.filter((item) => item.age < item.life);
    if (this.wave) {
      this.wave.age += delta;
      if (this.wave.age > 1.1) this.wave = null;
    }
  }

  hit(enemy, at, amount, center) {
    this.events.push({ enemy, killed: enemy.hp <= 0, breached: Boolean(enemy.breached) });
    if (enemy.breached) {
      this.trauma = Math.min(1, this.trauma + 0.7);
      this.flash = 0.6;
      this.burst(at.x + (center.x - at.x) * 0.12, at.y + (center.y - at.y) * 0.12, 26, ['#ffd98a', '#e2684a', '#5b3a32'], 170);
      return;
    }
    if (amount >= 1) {
      const last = this.numbers.findLast((item) => item.uid === enemy.uid && item.age < 0.25);
      if (last) last.value += amount;
      else this.numbers.push({ uid: enemy.uid, x: at.x + (Math.random() - 0.5) * 18, y: at.y - 30, vy: -34, value: amount, age: 0, life: 0.9 });
    }
    this.burst(at.x, at.y - 6, 4, ['#ffe6a6', '#ffb35c'], 90);
    if (enemy.hp <= 0) {
      this.trauma = Math.min(1, this.trauma + (enemy.captain ? 0.55 : 0.14));
      this.wrecks.push({ enemy: { ...enemy }, x: at.x, y: at.y, facing: at.facing, scale: at.scale, age: 0, life: 1.6, vy: enemy.type === 'air' ? 26 : 9 });
      this.burst(at.x, at.y, enemy.captain ? 40 : 18, enemy.type === 'air' ? ['#ffd98a', '#e2684a', '#77736a'] : ['#e9fff8', '#9fdcd8', '#c98a52'], enemy.captain ? 210 : 140);
    }
  }

  burst(x, y, count, colors, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * TAU;
      const pace = speed * (0.3 + Math.random() * 0.7);
      this.sparks.push({
        x, y, vx: Math.cos(angle) * pace, vy: Math.sin(angle) * pace * 0.7 - speed * 0.3, gravity: 230,
        color: colors[i % colors.length], size: 1.2 + Math.random() * 2.2, age: 0, life: 0.35 + Math.random() * 0.5,
      });
    }
  }

  shake(time) {
    const power = this.trauma ** 2 * 9;
    return { x: Math.sin(time * 71) * power, y: Math.cos(time * 57) * power * 0.7 };
  }

  drawUnder(ctx, { x, y, rx, ry, time }) {
    for (const wreck of this.wrecks) {
      const t = wreck.age / wreck.life;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.translate(wreck.x, wreck.y);
      ctx.rotate(wreck.facing * t * (wreck.enemy.type === 'air' ? 1.1 : 0.5));
      drawRaider(ctx, wreck.enemy, { x: 0, y: 0, scale: wreck.scale * (1 - t * 0.35), time, facing: wreck.facing });
      ctx.restore();
    }
    if (this.wave) {
      const t = this.wave.age / 1.1;
      ctx.save();
      for (const [offset, width, alpha] of [[0, 15, 0.5], [0.05, 5, 0.9], [-0.08, 4, 0.45]]) {
        const reach = 0.98 + (t + offset) * 0.62;
        ctx.globalAlpha = alpha * (1 - t);
        ctx.strokeStyle = '#d9fff5';
        ctx.lineWidth = width * (1 - t * 0.5);
        ctx.beginPath();
        ctx.ellipse(x, y, rx * reach, ry * reach, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // En 3D, les étincelles et les épaves sont dans le monde : il ne reste que chiffres et alerte.
  drawOver(ctx, width, height, sparks = true) {
    ctx.save();
    if (sparks) for (const spark of this.sparks) {
      ctx.globalAlpha = 1 - spark.age / spark.life;
      ctx.fillStyle = spark.color;
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, spark.size, 0, TAU);
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    for (const number of this.numbers) {
      ctx.globalAlpha = clamp((1 - number.age / number.life) * 1.6, 0, 1);
      ctx.font = `700 ${number.value > 30 ? 17 : 13}px Inter, system-ui, sans-serif`;
      ctx.strokeStyle = 'rgba(4,16,20,.86)';
      ctx.lineWidth = 3.4;
      ctx.strokeText(String(Math.round(number.value)), number.x, number.y);
      ctx.fillStyle = number.value > 30 ? '#ffd36b' : '#f6f1dc';
      ctx.fillText(String(Math.round(number.value)), number.x, number.y);
    }
    if (this.flash > 0) {
      // Un liseré rouge aux bords, jamais un flash plein écran.
      const edge = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.36, width / 2, height / 2, Math.max(width, height) * 0.62);
      edge.addColorStop(0, 'rgba(190,44,30,0)');
      edge.addColorStop(1, 'rgba(190,44,30,.62)');
      ctx.globalAlpha = this.flash;
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
  }
}
