// Décor cinématique : océan, tortue, relief, météo et lumière.
// Peinture seule : aucune fonction ne modifie l'état de la partie.
const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const mod = (value, size) => ((value % size) + size) % size;

export const WEATHER_LOOK = Object.freeze({
  Clair: { rain: 0, mist: 0, wind: 1, chop: 1, dim: 0, storm: false },
  'Pluie nourricière': { rain: 90, mist: 0.16, wind: 1.3, chop: 1.1, dim: 0.14, storm: false },
  'Brume nacrée': { rain: 0, mist: 0.62, wind: 0.5, chop: 0.6, dim: 0.03, storm: false },
  'Vents hauts': { rain: 0, mist: 0.05, wind: 3.2, chop: 1.6, dim: 0, storm: false },
  'Mer d’huile': { rain: 0, mist: 0.05, wind: 0.35, chop: 0.25, dim: 0, storm: false },
  'Orage lointain': { rain: 130, mist: 0.2, wind: 2.2, chop: 1.7, dim: 0.26, storm: true },
});
export const weatherLook = (name) => WEATHER_LOOK[name] || WEATHER_LOOK.Clair;

// dayProgress 0 = minuit, 0,5 = midi. Les poids donnent la nuit et la lumière rasante.
export function skyLight(dayProgress) {
  const day = (Math.sin(dayProgress * TAU - Math.PI / 2) + 1) / 2;
  const night = clamp((0.42 - day) / 0.36, 0, 1);
  const golden = clamp(1 - Math.abs(day - 0.42) / 0.3, 0, 1);
  return { day, night, golden };
}

// Un éclair doux et rare ; jamais lorsque les animations sont réduites.
export function lightning(time, look, moving) {
  if (!look.storm || !moving) return 0;
  const phase = mod(time, 11);
  return phase < 0.5 ? (1 - phase / 0.5) * 0.22 : 0;
}

export function canvasOf(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// Bruit de valeur périodique : les tuiles se raccordent sans couture.
export function tileNoise(x, y, period, seed = 0) {
  const at = (ix, iy) => {
    let h = Math.imul(mod(ix, period) + 1, 374761393) ^ Math.imul(mod(iy, period) + 1, 668265263) ^ Math.imul(seed + 1, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = (x - ix) ** 2 * (3 - 2 * (x - ix));
  const fy = (y - iy) ** 2 * (3 - 2 * (y - iy));
  const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * fx;
  const bottom = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * fx;
  return top + (bottom - top) * fy;
}

function noiseTexture(size, shade) {
  const canvas = canvasOf(size, size);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const [r, g, b, a] = shade(x / size, y / size);
      const i = (y * size + x) * 4;
      image.data[i] = r;
      image.data[i + 1] = g;
      image.data[i + 2] = b;
      image.data[i + 3] = a;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

let textures = null;
function getTextures() {
  if (textures) return textures;
  const fbm = (u, v, base, seed) => {
    let sum = 0;
    let gain = 0.55;
    for (let octave = 0; octave < 4; octave += 1) {
      const period = base << octave;
      sum += tileNoise(u * period, v * period, period, seed + octave) * gain;
      gain *= 0.5;
    }
    return sum;
  };
  textures = {
    // Caustiques : crêtes fines là où deux bruits se croisent.
    caustic: noiseTexture(256, (u, v) => {
      const warp = tileNoise(u * 5, v * 5, 5, 40) * 0.18;
      const a = 1 - Math.abs(2 * tileNoise((u + warp) * 9, (v + warp) * 9, 9, 3) - 1);
      const b = 1 - Math.abs(2 * tileNoise((u - warp) * 14, v * 14, 14, 9) - 1);
      return [214, 255, 246, Math.round(255 * clamp((a ** 9 * 0.75 + b ** 11 * 0.45) * tileNoise(u * 4, v * 4, 4, 70) * 1.5, 0, 1))];
    }),
    swell: noiseTexture(256, (u, v) => {
      const n = fbm(u, v, 3, 20);
      return n > 0.52 ? [120, 214, 214, Math.round(clamp((n - 0.52) * 520, 0, 120))]
        : [0, 18, 38, Math.round(clamp((0.52 - n) * 620, 0, 150))];
    }),
    ground: noiseTexture(128, (u, v) => {
      const n = fbm(u, v, 8, 60);
      return n > 0.52 ? [255, 250, 206, Math.round(clamp((n - 0.52) * 330, 0, 70))]
        : [4, 22, 20, Math.round(clamp((0.52 - n) * 400, 0, 90))];
    }),
    cloud: noiseTexture(192, (u, v) => {
      const d = Math.hypot((u - 0.5) * 2, (v - 0.5) * 2.5);
      const n = fbm(u, v, 4, 90);
      const lit = 222 + Math.round(33 * clamp(1.1 - v * 1.2, 0, 1));
      return [lit, lit, 255, Math.round(255 * clamp((n * 1.7 - 0.3) * (1 - d), 0, 1))];
    }),
  };
  textures.patterns = new WeakMap();
  return textures;
}

function pattern(ctx, name) {
  const set = getTextures();
  if (!set.patterns.has(ctx)) set.patterns.set(ctx, {});
  const known = set.patterns.get(ctx);
  return known[name] ||= ctx.createPattern(set[name], 'repeat');
}

function tiled(ctx, name, width, height, { x = 0, y = 0, scale = 1, squash = 0.56, alpha = 1, mode = 'source-over' }) {
  const fill = pattern(ctx, name);
  fill.setTransform(new DOMMatrix([scale, 0, 0, scale * squash, x, y]));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = mode;
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

// L'eau est floue par nature : elle se calcule en petit, vingt fois par seconde.
const WATER_SCALE = 0.4;
let water = null;
function waterLayer(scene) {
  const width = Math.max(1, Math.ceil(scene.width * WATER_SCALE));
  const height = Math.max(1, Math.ceil(scene.height * WATER_SCALE));
  const key = `${width}|${height}|${scene.weather}|${Math.round(scene.dayProgress * 200)}`;
  if (water?.key === key && Math.abs(scene.time - water.at) < 0.05) return water.canvas;
  const canvas = water && water.canvas.width === width && water.canvas.height === height
    ? water.canvas : canvasOf(width, height);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(WATER_SCALE, 0, 0, WATER_SCALE, 0, 0);
  paintWater(ctx, scene);
  water = { canvas, key, at: scene.time };
  return canvas;
}

function paintWater(ctx, { width, height, time, dayProgress, weather }) {
  const { day, night, golden } = skyLight(dayProgress);
  const look = weatherLook(weather);
  const base = ctx.createLinearGradient(0, 0, 0, height);
  const mix = (a, b) => a.map((value, i) => Math.round(value + (b[i] - value) * day));
  base.addColorStop(0, `rgb(${mix([8, 30, 52], [46, 142, 158])})`);
  base.addColorStop(0.55, `rgb(${mix([6, 24, 42], [22, 104, 126])})`);
  base.addColorStop(1, `rgb(${mix([3, 14, 28], [9, 62, 86])})`);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);

  const drift = time * 7;
  tiled(ctx, 'swell', width, height, { x: -drift, y: drift * 0.3, scale: 3.4, alpha: 0.55 });
  tiled(ctx, 'swell', width, height, { x: -drift * 1.9, y: -drift * 0.2, scale: 1.5, alpha: 0.32 * (0.4 + look.chop * 0.6) });
  const glint = 0.05 + day * 0.13;
  tiled(ctx, 'caustic', width, height, { x: -drift * 1.4, y: drift * 0.5, scale: 1.25, alpha: glint, mode: 'screen' });
  tiled(ctx, 'caustic', width, height, { x: drift * 0.8 + 90, y: -drift * 0.35, scale: 2.1, alpha: glint * 0.7, mode: 'screen' });

  // Le soleil puis la lune posent une nappe de lumière sur l'eau.
  const lightX = width * (0.5 - Math.cos(dayProgress * TAU + Math.PI / 2) * 0.34);
  const pool = ctx.createRadialGradient(lightX, height * 0.12, 0, lightX, height * 0.12, width * 0.62);
  const tint = golden > 0.3 ? '255,196,122' : night > 0.5 ? '158,196,255' : '232,255,236';
  pool.addColorStop(0, `rgba(${tint},${0.2 + golden * 0.26})`);
  pool.addColorStop(1, `rgba(${tint},0)`);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

}

export function drawSea(ctx, scene) {
  const { width, height, time, dayProgress, weather } = scene;
  const { day, night } = skyLight(dayProgress);
  const look = weatherLook(weather);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(waterLayer(scene), 0, 0, width, height);
  if (scene.tint) {
    // Teinte de la région : le gris moyen laisse l'eau d'origine intacte.
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = `rgb(${scene.tint.map((value) => Math.min(255, Math.round(value * 127)))})`;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  // Crêtes : traits courts qui naissent, blanchissent et retombent.
  ctx.save();
  ctx.lineCap = 'round';
  const crests = Math.round(clamp((width * height) / 15000, 24, 90) * clamp(look.chop, 0.3, 1.5));
  for (let i = 0; i < crests; i += 1) {
    const life = mod(time * (0.12 + (i % 5) * 0.018) + i * 0.377, 1);
    const cell = Math.floor(time * (0.12 + (i % 5) * 0.018) + i * 0.377);
    const x = mod(i * 197.3 + cell * 91.7, width);
    const y = mod(i * 113.9 + cell * 57.1, height);
    const reach = (9 + (i % 4) * 6) * Math.sin(life * Math.PI);
    ctx.globalAlpha = Math.sin(life * Math.PI) * (0.12 + day * 0.28);
    ctx.strokeStyle = '#e9fff8';
    ctx.lineWidth = 1 + (i % 3) * 0.5;
    ctx.beginPath();
    ctx.moveTo(x - reach, y);
    ctx.quadraticCurveTo(x, y - reach * 0.32, x + reach, y);
    ctx.stroke();
  }
  // La nuit, le plancton prend le relais des reflets.
  if (night > 0.05) {
    for (let i = 0; i < 70; i += 1) {
      const x = mod(i * 151.7 - time * 5, width);
      const y = mod(i * 87.3 + Math.sin(time * 0.3 + i) * 8, height);
      ctx.globalAlpha = night * (0.18 + 0.5 * Math.sin(time * 1.1 + i * 1.7) ** 2);
      ctx.fillStyle = i % 4 ? '#7deee2' : '#c8f4ff';
      ctx.beginPath();
      ctx.arc(x, y, 0.8 + (i % 3) * 0.5, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawClouds(ctx, { width, height, time, dayProgress, weather }) {
  const look = weatherLook(weather);
  const { day, golden } = skyLight(dayProgress);
  const { cloud } = getTextures();
  const count = width < 700 ? 3 : 6;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  for (let i = 0; i < count; i += 1) {
    const w = 230 + (i % 3) * 110;
    const h = w * 0.46;
    const x = mod(time * (6 + i) * look.wind + i * 331, width + w * 2) - w;
    const y = (i * 0.37 % 1) * height * 0.9 - h * 0.3;
    // Chaque nuage projette son ombre sur la mer, ce qui donne l'altitude.
    ctx.globalAlpha = 0.16 * day;
    ctx.filter = 'none';
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(shadowCloud(), x + 46, y + 92, w, h);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = (0.2 + day * 0.3 + golden * 0.06) * (look.storm ? 0.7 : 1);
    ctx.drawImage(cloud, x, y, w, h);
  }
  ctx.restore();
}

function shadowCloud() {
  const set = getTextures();
  if (!set.cloudShadow) {
    set.cloudShadow = canvasOf(192, 192);
    const ctx = set.cloudShadow.getContext('2d');
    ctx.drawImage(set.cloud, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#02121f';
    ctx.fillRect(0, 0, 192, 192);
  }
  return set.cloudShadow;
}

// Palette par âge : la peau et l'écaille gagnent en patine à mesure que la tortue grandit.
const SKIN = [['#7fb58a', '#3f7560', '#1d4239'], ['#80ae88', '#416f5d', '#1c3d37'], ['#87a883', '#4a6b58', '#203a34'], ['#93a37e', '#546650', '#28382f'], ['#a5a27c', '#61644b', '#2f362b']];
const SHELL = [['#8dbb7c', '#4b7d57', '#1f4636'], ['#93b177', '#53744f', '#233f32'], ['#a0a56f', '#62694a', '#2b382b'], ['#b19a69', '#6e6042', '#332f22'], ['#c5a56a', '#7a623c', '#38291b']];

function limb(ctx, x, y, angle, length, girth, colors, spots) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const paint = ctx.createLinearGradient(0, -girth, 0, girth);
  paint.addColorStop(0, colors[0]);
  paint.addColorStop(0.5, colors[1]);
  paint.addColorStop(1, colors[2]);
  ctx.fillStyle = paint;
  ctx.beginPath();
  ctx.moveTo(-length * 0.12, -girth * 0.55);
  ctx.bezierCurveTo(length * 0.3, -girth * 1.15, length * 0.8, -girth * 0.7, length, girth * 0.35);
  ctx.bezierCurveTo(length * 0.9, girth * 0.75, length * 0.5, girth * 0.62, length * 0.3, girth * 0.78);
  ctx.bezierCurveTo(length * 0.12, girth * 0.95, -length * 0.1, girth * 0.8, -length * 0.12, -girth * 0.55);
  ctx.fill();
  ctx.clip();
  for (let i = 0; i < spots; i += 1) {
    const t = (i * 0.5698) % 1;
    const px = length * (0.04 + t * 0.84);
    const py = girth * (((i * 0.7548) % 1) * 1.2 - 0.62) * (1 - t * 0.35);
    const size = girth * (0.16 - t * 0.06);
    ctx.fillStyle = 'rgba(12,38,34,.34)';
    ctx.beginPath();
    ctx.ellipse(px, py, size, size * 0.72, 0.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(222,240,186,.17)';
    ctx.beginPath();
    ctx.ellipse(px - size * 0.12, py - size * 0.16, size * 0.72, size * 0.46, 0.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

const shells = new Map();
function drawShell(ctx, shellW, shellH, tier, detail) {
  // La carapace ne bouge pas : une image par taille suffit.
  const { a } = ctx.getTransform();
  const density = Math.max(0.5, Math.ceil(a * 4) / 4);
  const width = Math.round(shellW);
  const height = Math.round(shellH);
  const key = `${width}|${height}|${tier}|${detail}|${density}`;
  let image = shells.get(key);
  if (!image) {
    if (shells.size > 24) shells.clear();
    image = canvasOf(Math.ceil(width * 1.12 * density), Math.ceil(height * 1.12 * density));
    const paint = image.getContext('2d');
    paint.setTransform(density, 0, 0, density, image.width / 2, image.height * 0.46);
    paintShell(paint, width, height, tier, detail);
    shells.set(key, image);
  }
  const w = image.width / density;
  const h = image.height / density;
  ctx.drawImage(image, -w / 2, -h * 0.46, w, h);
}

function paintShell(ctx, shellW, shellH, tier, detail) {
  const shell = SHELL[clamp(tier, 0, 4)];
  const rx = shellW * 0.53;
  const ry = shellH * 0.48;
  // Tranche de la carapace, puis dôme éclairé par le haut à gauche.
  const thickness = ry * 0.13;
  const edge = ctx.createLinearGradient(-rx, 0, rx, 0);
  edge.addColorStop(0, shell[1]);
  edge.addColorStop(0.45, shell[2]);
  edge.addColorStop(1, '#0d211c');
  ctx.fillStyle = edge;
  ctx.beginPath();
  ctx.ellipse(0, thickness, rx, ry, 0, 0, TAU);
  ctx.fill();
  const dome = ctx.createRadialGradient(-rx * 0.34, -ry * 0.5, rx * 0.06, 0, 0, rx * 1.05);
  dome.addColorStop(0, shell[0]);
  dome.addColorStop(0.58, shell[1]);
  dome.addColorStop(1, shell[2]);
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  ctx.fill();

  // Écailles : couronne marginale, puis grandes plaques costales à stries de croissance.
  const plate = (from, to, a, b, inset) => {
    const pad = inset / 2;
    const gap = (b - a) * inset;
    const inner = from + (to - from) * pad;
    const outer = to - (to - from) * pad;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * outer, ry * outer, 0, a + gap, b - gap);
    ctx.ellipse(0, 0, rx * inner, ry * inner, 0, b - gap, a + gap, true);
    ctx.closePath();
  };
  const crown = (count, from, to, offset, rings) => {
    for (let i = 0; i < count; i += 1) {
      const a = offset + (i / count) * TAU;
      const b = offset + ((i + 1) / count) * TAU;
      const light = Math.cos((a + b) / 2 + 2.2);
      plate(from, to, a, b, 0.05);
      ctx.fillStyle = light > 0 ? `rgba(238,240,178,${light * 0.24})` : `rgba(3,22,20,${-light * 0.36})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(8,30,25,.62)';
      ctx.lineWidth = Math.max(0.8, shellW * 0.0045);
      ctx.stroke();
      for (let ring = 1; ring <= rings; ring += 1) {
        plate(from, to, a, b, 0.05 + ring * 0.11);
        ctx.strokeStyle = ring % 2 ? 'rgba(236,240,186,.17)' : 'rgba(8,30,25,.24)';
        ctx.lineWidth = Math.max(0.6, shellW * 0.0025);
        ctx.stroke();
      }
    }
  };
  crown(12, 0.42, 0.87, 0.13, detail < 1 ? 1 : 3);
  crown(26, 0.87, 1, 0, detail < 1 ? 0 : 1);
  crown(6, 0.05, 0.42, 0.13, detail < 1 ? 0 : 2);

  // Mousse et lichen des vieilles carapaces.
  if (detail >= 1) {
    for (let i = 0; i < 9 + tier * 9; i += 1) {
      const angle = i * 2.399;
      const reach = 0.74 + ((i * 0.618) % 1) * 0.2;
      ctx.fillStyle = i % 3 ? 'rgba(112,170,92,.34)' : 'rgba(206,204,128,.24)';
      ctx.beginPath();
      ctx.ellipse(Math.cos(angle) * rx * reach, Math.sin(angle) * ry * reach, shellW * (0.008 + (i % 4) * 0.004), shellW * (0.005 + (i % 3) * 0.002), angle, 0, TAU);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(244,246,198,.4)';
  ctx.lineWidth = Math.max(1, shellW * 0.005);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.995, ry * 0.995, 0, Math.PI * 1.02, Math.PI * 1.72);
  ctx.stroke();
}

export function drawTurtle(ctx, { shellW, shellH, tier, time, detail = 1, tuck = 0 }) {
  const skin = SKIN[clamp(tier, 0, 4)];
  const swim = Math.sin(time * 0.9);
  const rx = shellW * 0.53;
  const ry = shellH * 0.48;
  const spots = Math.round(26 * detail);

  // Sillage et écume : ils ancrent la créature dans l'eau.
  ctx.save();
  for (let i = 0; i < 4; i += 1) {
    const breath = mod(time * 0.16 + i / 4, 1);
    ctx.globalAlpha = (1 - breath) * 0.3;
    ctx.strokeStyle = '#e6fff6';
    ctx.lineWidth = Math.max(1, shellW * 0.007 * (1 - breath * 0.6));
    ctx.setLineDash([shellW * 0.07, shellW * 0.035, shellW * 0.02, shellW * 0.04]);
    ctx.lineDashOffset = time * 7 + i * 31;
    ctx.beginPath();
    ctx.ellipse(-shellW * 0.02 * breath, shellH * 0.09, rx * (1.02 + breath * 0.24), ry * (1.02 + breath * 0.26), 0, 0, TAU);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Le sillage s'ouvre en chevrons d'écume brisée derrière la queue.
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#e6fff6';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i += 1) {
      const age = mod(time * 0.07 + i / 9, 1);
      const x = -rx * (0.92 + age * 1.1);
      const y = side * ry * (0.34 + age * 0.8);
      ctx.globalAlpha = Math.sin(age * Math.PI) * 0.34;
      ctx.lineWidth = Math.max(1, shellW * 0.006 * (1 - age * 0.5));
      ctx.beginPath();
      ctx.moveTo(x + rx * 0.09, y - side * ry * 0.09);
      ctx.quadraticCurveTo(x, y + side * ry * 0.03, x - rx * 0.12, y + side * ry * 0.06);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Nageoires : l'avant rame largement, l'arrière gouverne.
  limb(ctx, rx * 0.5, -ry * 0.72, -0.72 + swim * 0.07, rx * 0.66, ry * 0.25, skin, spots);
  limb(ctx, -rx * 0.62, -ry * 0.6, -2.62 - swim * 0.05, rx * 0.4, ry * 0.17, skin, Math.round(spots * 0.6));
  limb(ctx, rx * 0.5, ry * 0.8, 0.62 - swim * 0.09, rx * 0.74, ry * 0.27, skin, spots);
  limb(ctx, -rx * 0.6, ry * 0.74, 2.6 + swim * 0.06, rx * 0.46, ry * 0.18, skin, Math.round(spots * 0.6));
  limb(ctx, -rx * 0.95, 0, Math.PI + swim * 0.05, rx * 0.26, ry * 0.09, skin, 6);

  // Cou, tête, bec et œil.
  const headX = rx * (1.24 - tuck * 0.2);
  const headY = -ry * 0.05 + swim * shellH * 0.008;
  const neck = ctx.createLinearGradient(0, -ry * 0.24, 0, ry * 0.26);
  neck.addColorStop(0, skin[0]);
  neck.addColorStop(0.5, skin[1]);
  neck.addColorStop(1, skin[2]);
  ctx.fillStyle = neck;
  ctx.beginPath();
  ctx.moveTo(rx * 0.8, -ry * 0.26);
  ctx.quadraticCurveTo(rx * 1.03, -ry * 0.2, headX, headY - ry * 0.21);
  ctx.lineTo(headX, headY + ry * 0.2);
  ctx.quadraticCurveTo(rx * 1.02, ry * 0.26, rx * 0.8, ry * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(14,42,36,.4)';
  ctx.lineWidth = Math.max(0.8, shellW * 0.004);
  for (let fold = 0; fold < 4; fold += 1) {
    const x = rx * (0.98 + fold * 0.05);
    ctx.beginPath();
    ctx.moveTo(x, -ry * 0.19);
    ctx.quadraticCurveTo(x + rx * 0.035, 0, x, ry * 0.21);
    ctx.stroke();
  }
  const hw = rx * 0.25;
  const hh = ry * 0.27;
  const head = ctx.createRadialGradient(headX - hw * 0.1, headY - hh * 0.6, hw * 0.08, headX, headY, hw * 1.2);
  head.addColorStop(0, skin[0]);
  head.addColorStop(0.6, skin[1]);
  head.addColorStop(1, skin[2]);
  ctx.save();
  ctx.fillStyle = head;
  ctx.beginPath();
  ctx.moveTo(headX - hw * 0.72, headY - hh * 0.62);
  ctx.bezierCurveTo(headX - hw * 0.1, headY - hh * 1.2, headX + hw * 0.75, headY - hh * 0.86, headX + hw * 1.02, headY - hh * 0.04);
  ctx.quadraticCurveTo(headX + hw * 1.1, headY + hh * 0.34, headX + hw * 0.86, headY + hh * 0.46);
  ctx.bezierCurveTo(headX + hw * 0.4, headY + hh * 0.95, headX - hw * 0.3, headY + hh * 0.9, headX - hw * 0.72, headY + hh * 0.66);
  ctx.closePath();
  ctx.fill();
  ctx.clip();
  for (let i = 0; i < 15 * detail; i += 1) {
    const px = headX + hw * (((i * 0.618) % 1) * 1.1 - 0.72);
    const py = headY - hh * (0.86 - ((i * 0.7548) % 1) * 0.78);
    ctx.fillStyle = i % 2 ? 'rgba(13,40,35,.3)' : 'rgba(226,240,190,.16)';
    ctx.beginPath();
    ctx.ellipse(px, py, hw * 0.12, hh * 0.13, 0.3, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(10,30,28,.66)';
  ctx.lineWidth = Math.max(0.9, shellW * 0.0045);
  ctx.beginPath();
  ctx.moveTo(headX + hw * 1.0, headY + hh * 0.26);
  ctx.quadraticCurveTo(headX + hw * 0.6, headY + hh * 0.3, headX + hw * 0.18, headY + hh * 0.44);
  ctx.stroke();
  const eye = Math.max(1.4, hh * 0.17);
  const eyeX = headX + hw * 0.42;
  const eyeY = headY - hh * 0.24;
  const blink = mod(time, 6.3) > 6.12 ? 0.15 : 1;
  ctx.fillStyle = skin[2];
  ctx.beginPath();
  ctx.ellipse(eyeX, eyeY, eye * 1.5, eye * 1.25, 0.1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e4b04c';
  ctx.beginPath();
  ctx.ellipse(eyeX, eyeY, eye, eye * 0.95 * blink, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#10201d';
  ctx.beginPath();
  ctx.ellipse(eyeX + eye * 0.12, eyeY, eye * 0.5, eye * 0.72 * blink, 0, 0, TAU);
  ctx.fill();
  if (blink === 1) {
    ctx.fillStyle = '#fffbe4';
    ctx.beginPath();
    ctx.arc(eyeX - eye * 0.22, eyeY - eye * 0.32, eye * 0.22, 0, TAU);
    ctx.fill();
  }

  drawShell(ctx, shellW, shellH, tier, detail);
}

export function groundTexture(ctx, x, y, tileW, tileH) {
  const fill = pattern(ctx, 'ground');
  const scale = tileW / 74;
  fill.setTransform(new DOMMatrix([scale, scale * 0.5, -scale, scale * 0.5, x, y]));
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x, y - tileH / 2);
  ctx.lineTo(x + tileW / 2, y);
  ctx.lineTo(x, y + tileH / 2);
  ctx.lineTo(x - tileW / 2, y);
  ctx.closePath();
  ctx.fill();
}

export function drawTree(ctx, x, y, size, sway = 0) {
  ctx.fillStyle = '#4b3a28';
  ctx.fillRect(x - size * 0.07, y, size * 0.14, size * 0.45);
  for (const [height, reach, dark, light] of [[0.16, 0.5, '#1c4433', '#3a7049'], [-0.16, 0.41, '#235239', '#4b8553'], [-0.46, 0.29, '#2c6142', '#69a263']]) {
    const top = y + size * (height - 0.46);
    const base = y + size * height;
    const lean = sway * (0.5 - height) * size;
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(x + lean, top);
    ctx.lineTo(x + reach * size + lean * 0.6, base);
    ctx.quadraticCurveTo(x, base + size * 0.15, x - reach * size + lean * 0.6, base);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(x + lean, top);
    ctx.lineTo(x - reach * size * 0.1 + lean * 0.6, base + size * 0.05);
    ctx.lineTo(x - reach * size * 0.92 + lean * 0.6, base - size * 0.01);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawBoulder(ctx, x, y, size) {
  const facet = (color, points) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([px, py], i) => (i ? ctx.lineTo(x + px * size, y + py * size) : ctx.moveTo(x + px * size, y + py * size)));
    ctx.closePath();
    ctx.fill();
  };
  facet('#6b7677', [[-0.58, 0.24], [-0.4, -0.2], [-0.12, -0.52], [0.3, -0.38], [0.56, 0.04], [0.5, 0.32], [0, 0.42]]);
  facet('#b9c3ba', [[-0.4, -0.2], [-0.12, -0.52], [0.3, -0.38], [0.04, -0.12]]);
  facet('#95a09d', [[-0.58, 0.24], [-0.4, -0.2], [0.04, -0.12], [0, 0.42]]);
  facet('#4b575b', [[0.04, -0.12], [0.3, -0.38], [0.56, 0.04], [0.5, 0.32], [0, 0.42]]);
}

// Donne du volume à un bâtiment dessiné de face : silhouette extrudée, puis modelé gauche-droite.
export function sculpt(source, extrusion) {
  const { width, height } = source;
  const flat = canvasOf(width, height);
  const flatCtx = flat.getContext('2d');
  flatCtx.drawImage(source, 0, 0);
  flatCtx.globalCompositeOperation = 'source-atop';
  const shade = flatCtx.createLinearGradient(width * 0.24, 0, width * 0.76, 0);
  shade.addColorStop(0, 'rgba(255,244,206,.3)');
  shade.addColorStop(0.42, 'rgba(255,244,206,0)');
  shade.addColorStop(1, 'rgba(6,18,34,.46)');
  flatCtx.fillStyle = shade;
  flatCtx.fillRect(0, 0, width, height);
  const side = canvasOf(width, height);
  const sideCtx = side.getContext('2d');
  sideCtx.drawImage(source, 0, 0);
  sideCtx.globalCompositeOperation = 'source-atop';
  sideCtx.fillStyle = 'rgba(10,26,34,.68)';
  sideCtx.fillRect(0, 0, width, height);
  const result = canvasOf(width, height);
  const ctx = result.getContext('2d');
  for (let step = Math.ceil(extrusion); step > 0; step -= 1) ctx.drawImage(side, step, -step * 0.5);
  ctx.drawImage(flat, 0, 0);
  return result;
}

export function drawBirds(ctx, { width, height, time, dayProgress }) {
  const { night } = skyLight(dayProgress);
  if (night > 0.7) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i += 1) {
    const x = mod(time * (24 + (i % 3) * 3) + i * 46 + (i > 3 ? width * 0.5 : 0), width + 240) - 120;
    const y = height * (i > 3 ? 0.74 : 0.2) + (i % 4) * 17 + Math.sin(time * 0.5 + i) * 12;
    const flap = Math.sin(time * 5.5 + i * 1.3) * 3.4;
    for (const [dx, dy, color, alpha] of [[24, 44, '#02131c', 0.2], [0, 0, '#f7fbf0', 0.85]]) {
      ctx.globalAlpha = alpha * (1 - night);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(x + dx - 7, y + dy - flap);
      ctx.quadraticCurveTo(x + dx - 3, y + dy - 2.5, x + dx, y + dy);
      ctx.quadraticCurveTo(x + dx + 3, y + dy - 2.5, x + dx + 7, y + dy - flap);
      ctx.stroke();
    }
  }
  ctx.restore();
}

const glows = new Map();
function glow(color) {
  if (!glows.has(color)) {
    const canvas = canvasOf(96, 96);
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
    gradient.addColorStop(0, `rgba(${color},.95)`);
    gradient.addColorStop(0.3, `rgba(${color},.42)`);
    gradient.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 96, 96);
    glows.set(color, canvas);
  }
  return glows.get(color);
}

// Étalonnage : nuit bleutée, heure dorée, puis lampes de la cité par-dessus la nuit.
export function gradeScene(ctx, { width, height, time, dayProgress, weather, lights = [] }) {
  const { night, golden } = skyLight(dayProgress);
  const look = weatherLook(weather);
  ctx.save();
  if (night > 0 || look.dim > 0) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = clamp(night * 0.62 + look.dim, 0, 0.72);
    ctx.fillStyle = '#31508c';
    ctx.fillRect(0, 0, width, height);
  }
  if (golden > 0.05) {
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = golden * 0.42;
    ctx.fillStyle = '#ffb066';
    ctx.fillRect(0, 0, width, height);
  }
  const power = clamp(night + golden * 0.35 + look.dim, 0, 1);
  if (power > 0.05) {
    ctx.globalCompositeOperation = 'lighter';
    for (const light of lights) {
      const flicker = 0.9 + 0.1 * Math.sin(time * 6 + light.x);
      const image = glow(light.color);
      for (const [scale, alpha] of [[1, 0.42], [0.24, 0.9]]) {
        const r = light.radius * scale;
        ctx.globalAlpha = power * alpha * flicker;
        ctx.drawImage(image, light.x - r, light.y - r * 0.8, r * 2, r * 1.6);
      }
    }
  }
  ctx.restore();
}

export function drawWeather(ctx, { width, height, time, weather, moving }) {
  const look = weatherLook(weather);
  ctx.save();
  if (look.mist > 0.1) {
    const { cloud } = getTextures();
    ctx.imageSmoothingEnabled = true;
    for (let i = 0; i < 7; i += 1) {
      const w = width * (0.62 + (i % 3) * 0.16);
      const h = height * 0.44;
      ctx.globalAlpha = look.mist * 0.62;
      ctx.drawImage(cloud, mod(time * (9 + i * 2) + i * width * 0.29, width + w) - w, (i * 0.31 % 1) * height - h * 0.4, w, h);
    }
  }
  if (look.rain) {
    ctx.strokeStyle = '#d3ecf5';
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = 0.34;
    ctx.beginPath();
    for (let i = 0; i < look.rain; i += 1) {
      const speed = 620 + (i % 5) * 90;
      const y = mod(i * 97 + time * speed, height + 60) - 30;
      const x = mod(i * 163 - time * 70 * look.wind, width + 40) - 20;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3 * look.wind, y + 17);
    }
    ctx.stroke();
    // Impacts en anneaux sur la mer et la carapace.
    ctx.lineWidth = 0.9;
    for (let i = 0; i < look.rain / 3; i += 1) {
      const life = mod(time * 1.7 + i * 0.37, 1);
      const cell = Math.floor(time * 1.7 + i * 0.37);
      ctx.globalAlpha = (1 - life) * 0.3;
      ctx.beginPath();
      ctx.ellipse(mod(i * 211 + cell * 73, width), mod(i * 131 + cell * 47, height), life * 8, life * 3.6, 0, 0, TAU);
      ctx.stroke();
    }
  }
  if (look.wind > 2) {
    ctx.strokeStyle = '#f2fff8';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 9; i += 1) {
      const x = mod(i * 233 + time * 340, width + 400) - 200;
      const y = mod(i * 131, height);
      ctx.globalAlpha = 0.14;
      ctx.beginPath();
      ctx.moveTo(x - 110, y);
      ctx.bezierCurveTo(x - 40, y - 9, x + 20, y + 9, x + 110, y - 3);
      ctx.stroke();
    }
  }
  const flash = lightning(time, look, moving);
  if (flash) {
    ctx.globalAlpha = flash;
    ctx.fillStyle = '#dbe9ff';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}

// Eau peu profonde et écume autour d'un monde de l'archipel.
export function drawShallows(ctx, x, y, radius, time) {
  const water = ctx.createRadialGradient(x, y, radius * 0.5, x, y, radius * 2);
  water.addColorStop(0, 'rgba(120,232,214,.4)');
  water.addColorStop(0.55, 'rgba(86,204,200,.15)');
  water.addColorStop(1, 'rgba(86,204,200,0)');
  ctx.save();
  ctx.translate(0, y * 0.4);
  ctx.scale(1, 0.6);
  ctx.fillStyle = water;
  ctx.fillRect(x - radius * 2, y - radius * 2, radius * 4, radius * 4);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = '#eafff6';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 2; i += 1) {
    const life = mod(time * 0.2 + i / 2, 1);
    ctx.globalAlpha = (1 - life) * 0.4;
    ctx.beginPath();
    ctx.ellipse(x, y + radius * 0.34, radius * (1 + life * 0.6), radius * (0.5 + life * 0.3), 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}
