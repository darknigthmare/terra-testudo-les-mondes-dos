// Vie de la cité : chemins, habitants, bateaux et dirigeables. Tout découle de
// l'état et de l'heure ; rien n'est simulé ni sauvegardé.
import { skyLight } from './scenery.js';

const TAU = Math.PI * 2;
const DIRECTIONS = [[1, 0], [0, 1], [1, 1], [1, -1]];
const COATS = ['#d98a5b', '#7fb4c9', '#e3c36a', '#b6749a', '#93b86f', '#e6dcc4'];

// Paires de bâtiments voisins : elles portent les chemins et les promenades.
export function cityLinks(tiles, lived = (tile) => tile.building, diagonals = true) {
  const byKey = new Map(tiles.map((tile) => [`${tile.x},${tile.y}`, tile]));
  const links = [];
  for (const tile of tiles) {
    if (!lived(tile)) continue;
    for (const [dx, dy] of diagonals ? DIRECTIONS : DIRECTIONS.slice(0, 2)) {
      const next = byKey.get(`${tile.x + dx},${tile.y + dy}`);
      if (next && lived(next)) links.push([tile, next]);
    }
  }
  return links;
}

// Les faubourgs poussent seuls sur les terrains nus, de proche en proche autour des
// bâtiments, un pâté de maisons par habitant au-delà du hameau. Pur décor : la case reste libre.
export function suburbs(tiles, population, tier) {
  const homes = new Map();
  let left = Math.floor(population) - 12;
  if (left <= 0) return homes;
  const byKey = new Map(tiles.map((tile) => [`${tile.x},${tile.y}`, tile]));
  const middle = (tiles[0].x + tiles[0].y + tiles.at(-1).x + tiles.at(-1).y) / 4;
  const reach = Math.max(...tiles.map((tile) => tile.x)) - middle;
  const fromCenter = (tile) => Math.hypot(tile.x - middle, tile.y - middle);
  const queue = tiles.filter((tile) => tile.building).sort((a, b) => fromCenter(a) - fromCenter(b));
  const seen = new Set(queue);
  for (let i = 0; i < queue.length && left > 0; i += 1) {
    const { x, y } = queue[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const tile = byKey.get(`${x + dx},${y + dy}`);
      if (!tile || seen.has(tile)) continue;
      seen.add(tile);
      queue.push(tile);
      const seed = (Math.imul(tile.x, 73856093) ^ Math.imul(tile.y, 19349663)) >>> 0;
      // Une place ou un jardin de temps en temps laisse respirer les quartiers.
      if (left <= 0 || seed % 8 === 0 || !['grass', 'ridge', 'rock'].includes(tile.terrain)) continue;
      // Les tours se serrent au centre des grandes cités, les maisons en bordure.
      const height = tier - 1 - Math.floor(fromCenter(tile) / reach * 2.6 + (seed % 5) / 4 - 0.2);
      homes.set(tile, { style: Math.max(0, Math.min(2, height)), variant: seed % 9 });
      left -= 1;
    }
  }
  return homes;
}

const ROOFS = ['#935443', '#3d6f70', '#80693f', '#65557a', '#9b6748', '#46607a'];
const WALLS = ['#b3a88c', '#9a937f', '#a8a69c', '#a98a72'];

export function paintSuburb(ctx, style, variant) {
  const plots = [[-17, -7], [2, -11], [18, -5], [-9, 6], [10, 8]];
  plots.forEach(([x, y], i) => {
    const seed = (i * 5 + variant * 3 + i * variant) % 7;
    if (seed === 6 && i !== 1) return;
    const w = 10 + seed % 3 * 2;
    const h = [8, 13, 18][style] + seed * [0.5, 1.4, 2.8][style];
    const tower = style === 2 && (seed + variant) % 3 === 0;
    ctx.fillStyle = WALLS[(seed + variant) % 4];
    ctx.fillRect(x - w / 2, y - h, w, h + 3);
    ctx.fillStyle = 'rgba(20,34,40,.3)';
    ctx.fillRect(x + w * 0.18, y - h, w * 0.32, h + 3);
    ctx.fillStyle = ROOFS[(seed + variant * 2) % 6];
    ctx.beginPath();
    if (tower) {
      ctx.ellipse(x, y - h, w * 0.56, w * 0.6, 0, Math.PI, TAU);
      ctx.rect(x - 0.7, y - h - w, 1.4, w * 0.5);
    } else {
      ctx.moveTo(x - w * 0.66, y - h + 0.5);
      ctx.lineTo(x, y - h - w * 0.55);
      ctx.lineTo(x + w * 0.66, y - h + 0.5);
    }
    ctx.fill();
    for (let row = 3; row < h - 1; row += 5) {
      ctx.fillStyle = (row + seed) % 3 ? '#e8c67c' : '#3c545e';
      ctx.fillRect(x - w * 0.3, y - row - 1, 2, 2.4);
      ctx.fillRect(x + w * 0.08, y - row - 1, 2, 2.4);
    }
  });
}

// La nuit vide les rues sans les éteindre tout à fait.
export function walkerCount(population, night, links) {
  if (!links) return 0;
  return Math.min(150, links * 3, Math.ceil(population * 0.5 * (1 - night * 0.65)));
}

export function drawRoads(ctx, links, place, tileW) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [color, width, dash] of [['rgba(46,38,28,.5)', 0.17, []], ['#b59c72', 0.115, []], ['rgba(238,222,178,.5)', 0.05, [tileW * 0.03, tileW * 0.07]]]) {
    // Les pavés en pointillés coûtent cher à tracer et se perdent dans une grande ville.
    if (dash.length && links.length > 250) continue;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(0.3, tileW * width);
    ctx.setLineDash(dash);
    ctx.beginPath();
    for (const [a, b] of links) {
      const from = place(a.x, a.y);
      const to = place(b.x, b.y);
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// Rend la liste triée des passants : l'appelant les glisse entre les bâtiments.
export function walkers({ links, place, tileW, time, population, dayProgress }) {
  const { night } = skyLight(dayProgress);
  const count = walkerCount(population, night, links.length);
  const size = Math.max(0.9, tileW * 0.075);
  const crowd = [];
  for (let i = 0; i < count; i += 1) {
    const [a, b] = links[(i * 97) % links.length];
    const phase = (time * (0.05 + (i % 5) * 0.009) + i * 0.377) % 2;
    const t = phase < 1 ? phase : 2 - phase;
    const from = place(a.x, a.y);
    const to = place(b.x, b.y);
    const lane = ((i % 3) - 1) * tileW * 0.045;
    const x = from.x + (to.x - from.x) * t + lane;
    const y = from.y + (to.y - from.y) * t + lane * 0.4 - Math.abs(Math.sin(time * 6 + i)) * size * 0.3;
    crowd.push({ x, y, size, night, coat: COATS[i % COATS.length], order: (a.x + a.y) * (1 - t) + (b.x + b.y) * t });
  }
  return crowd.sort((one, other) => one.order - other.order);
}

export function drawWalker(ctx, { x, y, size, night, coat }) {
  ctx.fillStyle = 'rgba(8,22,20,.4)';
  ctx.beginPath();
  ctx.ellipse(x + size * 0.4, y + size * 0.1, size * 0.9, size * 0.35, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(x - size * 0.6, y);
  ctx.lineTo(x, y - size * 1.9);
  ctx.lineTo(x + size * 0.6, y);
  ctx.fill();
  ctx.fillStyle = '#e8c9a0';
  ctx.beginPath();
  ctx.arc(x, y - size * 1.95, size * 0.46, 0, TAU);
  ctx.fill();
  if (night > 0.3) {
    ctx.fillStyle = `rgba(255,200,110,${night})`;
    ctx.beginPath();
    ctx.arc(x + size * 0.9, y - size, size * 0.36, 0, TAU);
    ctx.fill();
  }
}

function boat(ctx, x, y, size, facing, loaded) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(233,255,248,.4)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-facing * size * 0.7, size * 0.3);
  ctx.quadraticCurveTo(-facing * size * 1.4, size * 0.2, -facing * size * 2.2, size * 0.55);
  ctx.stroke();
  ctx.scale(facing, 1);
  ctx.fillStyle = '#6b4a30';
  ctx.beginPath();
  ctx.moveTo(-size, -size * 0.05);
  ctx.quadraticCurveTo(0, size * 0.85, size * 1.15, -size * 0.2);
  ctx.closePath();
  ctx.fill();
  if (loaded) {
    ctx.fillStyle = '#c79b5a';
    ctx.fillRect(-size * 0.65, -size * 0.36, size * 0.4, size * 0.36);
  }
  ctx.fillStyle = '#f0e6c8';
  ctx.beginPath();
  ctx.moveTo(0, -size * 1.7);
  ctx.quadraticCurveTo(size * 1.1, -size * 0.9, size * 0.05, -size * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3f9c94';
  ctx.fillRect(-size * 0.02, -size * 1.95, size * 0.4, size * 0.22);
  ctx.restore();
}

function airship(ctx, x, y, size, facing) {
  ctx.save();
  ctx.fillStyle = 'rgba(2,19,28,.2)';
  ctx.beginPath();
  ctx.ellipse(x + size, y + size * 3.6, size * 1.2, size * 0.4, 0, 0, TAU);
  ctx.fill();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  for (const [color, dy, rx, ry] of [['#8a4f3a', 0, 1.7, 0.8], ['#c98a55', -0.1, 1.55, 0.62], ['#edc88a', -0.3, 1.1, 0.3]]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, dy * size, rx * size, ry * size, 0, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#3f9c94';
  ctx.beginPath();
  ctx.moveTo(-size * 1.1, 0);
  ctx.lineTo(-size * 2.1, -size * 0.85);
  ctx.lineTo(-size * 1.75, 0);
  ctx.lineTo(-size * 2.1, size * 0.75);
  ctx.fill();
  ctx.strokeStyle = '#4b3325';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-size * 0.5, size * 0.65);
  ctx.lineTo(-size * 0.4, size * 1.15);
  ctx.moveTo(size * 0.5, size * 0.65);
  ctx.lineTo(size * 0.4, size * 1.15);
  ctx.stroke();
  ctx.fillStyle = '#4b3325';
  ctx.fillRect(-size * 0.55, size * 1.1, size * 1.1, size * 0.4);
  ctx.restore();
}

// Les navires rentrent au port pendant un raid : l'appelant ne dessine plus la flotte.
export function drawFleet(ctx, { ships, blimps, x, y, rx, ry, time, layer, scale = 1 }) {
  if (layer === 'sea') {
    for (let i = 0; i < Math.min(4, ships); i += 1) {
      const angle = time * (0.045 + i * 0.006) + i * 1.9;
      const reach = 1.32 + (i % 2) * 0.16;
      boat(ctx, x + Math.cos(angle) * rx * reach, y + Math.sin(angle) * ry * reach, (rx * 0.032 + 5) * scale, Math.sin(angle) > 0 ? -1 : 1, i % 2 === 0);
    }
    return;
  }
  for (let i = 0; i < Math.min(3, blimps); i += 1) {
    const angle = -time * (0.05 + i * 0.008) + i * 2.4;
    airship(ctx, x + Math.cos(angle) * rx * 0.86, y - ry * 0.55 + Math.sin(angle) * ry * 0.5 + Math.sin(time + i) * 4, (rx * 0.022 + 6) * scale, Math.sin(angle) > 0 ? 1 : -1);
  }
}
