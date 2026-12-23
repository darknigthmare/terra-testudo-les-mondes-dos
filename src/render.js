import { BUILDINGS, MAX_GRID, TERRAIN, TIERS } from './data.js';
import { BattleFx, drawRaider } from './battle.js';
import { enemyIconPath } from './icons.js';
import { cityLinks, drawFleet, drawRoads, drawWalker, paintSuburb, suburbs, walkers } from './life.js';
import { canvasOf, drawBirds, drawBoulder, drawClouds, drawSea, drawShallows, drawTree, drawTurtle, drawWeather, gradeScene, groundTexture, sculpt, weatherLook } from './scenery.js';
import { regionOf } from './voyage.js';
import { Stage } from './world3d/stage.js';
import { ARRIVAL, activeBounds, activeTiles, clamp, countBuildings, getTile, isTileActive, lerp, validateBuild } from './state.js';

const TERRAIN_COLORS = {
  grass: { top: '#4c8a65', side: '#275541', accent: '#78b47f' },
  fertile: { top: '#7c8453', side: '#4c4c30', accent: '#b7ae67' },
  forest: { top: '#356f55', side: '#1d493a', accent: '#6aa56d' },
  rock: { top: '#687a78', side: '#3b4a4a', accent: '#a9b2aa' },
  spring: { top: '#3c8790', side: '#23565d', accent: '#8bd1c9' },
  ridge: { top: '#596867', side: '#313e3f', accent: '#8f9994' },
};

const CATEGORY_COLORS = {
  habitat: '#d9b779', production: '#7fac6f', support: '#65a6a1', commerce: '#cfaa55',
  defense: '#a8796b', military: '#ad735f', industry: '#8d8e9d', science: '#7f92ba',
  spirit: '#9a82c0', monument: '#d4c279',
};

// Sprite height in local building space, used to keep damage bars above each roof.
const BUILDING_TOP = {
  home: -30, farm: -27, lumberCamp: -24, quarry: -25, well: -25,
  watchtower: -38, market: -33, harbor: -30, palisade: -23, healer: -30,
  workshop: -29, ballista: -27, skyDock: -45, reservoir: -25, academy: -30,
  temple: -40, aerie: -29, stoneWall: -23, greatMarket: -33, worldRoot: -44,
  citadel: -50, stormCannon: -35, grandSanctuary: -49, worldGate: -33,
};

// These drawings pulse with time, so their sculpted sprite is refreshed instead of cached for good.
const LIVE_BUILDINGS = new Set(['stormCannon', 'worldRoot', 'worldGate']);
const LIGHT_COLORS = {
  spirit: '196,164,255', science: '158,196,255', monument: '255,224,150', support: '150,238,226',
};
const SPRITE_BOX = { width: 104, height: 100, x: 52, y: 66 };

const MIN_ZOOM = 0.55;
const MAX_ZOOM = 1.55;
// La tête dépasse à droite : la carapace se décale d'autant.
const CENTER_X = 0.47;
// Une case atteint toujours cette largeur au zoom maximal, même sur une mégalopole.
const CLOSE_TILE = 76;
const CLOSE_TILE_3D = 190;
// Au-delà, certains téléphones refusent l'image du sol.
const LAYER_LIMIT = 4096;

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function mixColor(a, b, t) {
  const parse = (hex) => {
    const value = hex.replace('#', '');
    return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
  };
  const [ar, ag, ab] = parse(a);
  const [br, bg, bb] = parse(b);
  const r = Math.round(lerp(ar, br, t));
  const g = Math.round(lerp(ag, bg, t));
  const bl = Math.round(lerp(ab, bb, t));
  return `rgb(${r}, ${g}, ${bl})`;
}

function drawShadow(ctx, x, y, rx, ry, alpha = 0.24) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, rx);
  gradient.addColorStop(0, `rgba(5, 18, 24, ${alpha})`);
  gradient.addColorStop(1, 'rgba(5, 18, 24, 0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

const SHOT_COLORS = { ball: '#ff9a4a', bomb: '#ff6a3a', venom: '#8dff6a', spark: '#b0b0ff' };

export class TurtleRenderer {
  // `backdrop` : toile du monde 3D, placée sous celle-ci. Sans WebGL 2, tout est peint en 2D.
  constructor(canvas, backdrop = null, graphics = 'auto') {
    this.canvas = canvas;
    this.backdrop = backdrop;
    this.stage = null;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.mode = 'shell';
    this.hoverTile = null;
    this.selectedTile = null;
    this.hoverNodeId = null;
    this.selectedNodeId = null;
    this.zoomAnchor = null;
    this.nodePositions = new Map();
    this.enemyPositions = new Map();
    this.layout = null;
    this.time = 0;
    this.moving = true;
    this.sprites = new Map();
    this.layers = new Map();
    this.city = null;
    this.camera = { zoom: 1, panX: 0, panY: 0 };
    this.zoomTarget = 1;
    this.fx = new BattleFx();
    this.quality = 1;
    this.pace = { at: 0, slow: 0, frames: 0 };
    this.celebration = null;
    this.pointer = { x: -999, y: -999 };
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas.parentElement);
    this.setGraphics(graphics);
  }

  // auto : 3D qui s'allège seule ; high : 3D au plus fin ; light : dessin 2D.
  setGraphics(graphics) {
    if (graphics === this.graphics) return;
    this.graphics = graphics;
    if (graphics === 'light') this.leave3D();
    else if (this.backdrop && !this.lost3D) {
      try {
        this.stage ||= new Stage(this.backdrop);
        this.stage.world.level = graphics === 'high' ? 2 : window.matchMedia('(pointer: coarse)').matches ? 1 : 2;
        this.backdrop.hidden = false;
        this.backdrop.addEventListener('webglcontextlost', () => { this.lost3D = true; this.leave3D(); }, { once: true });
      } catch (error) {
        console.warn('Rendu 3D indisponible, dessin 2D utilisé.', error);
        this.lost3D = true;
        this.leave3D();
      }
    }
    this.resetCamera();
    this.resize();
  }

  leave3D() {
    this.stage = null;
    this.layout = null;
    if (!this.backdrop) return;
    // Une toile garde son contexte pour toujours : on en met une neuve pour un éventuel retour.
    const fresh = this.backdrop.cloneNode(false);
    this.backdrop.replaceWith(fresh);
    this.backdrop = fresh;
    fresh.hidden = true;
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1) * this.quality);
    this.width = Math.max(320, rect.width);
    this.height = Math.max(320, rect.height);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.stage?.resize(this.width, this.height, this.dpr);
  }

  // Les cascades grondent davantage quand on s'en approche ; par paliers, pour ne pas agiter le son.
  fallsVolume() {
    if (this.mode === 'world') return 0;
    return Math.round(clamp(this.camera.zoom / 3, 0.15, 1) * 10) / 10 * 0.4;
  }

  setMode(mode) {
    this.mode = mode;
    this.hoverTile = null;
    this.hoverNodeId = null;
    this.fx.clear();
  }

  // Sur un écran dense et un appareil lent, on baisse la finesse avant la fluidité.
  watchPace(now) {
    const gap = now - this.pace.at;
    this.pace.at = now;
    if (this.stage) {
      this.watch3D(gap);
      return;
    }
    if (gap <= 0 || gap > 250 || this.dpr <= 1) return;
    this.pace.frames += 1;
    if (gap > 30) this.pace.slow += 1;
    if (this.pace.frames < 120) return;
    if (this.pace.slow > 80) {
      this.quality = Math.max(0.5, this.quality - 0.2);
      this.resize();
    }
    this.pace.slow = 0;
    this.pace.frames = 0;
  }

  // Moins de 26 images par seconde : effets allégés, puis 2D si l'appareil ne suit vraiment pas.
  watch3D(gap) {
    if (this.graphics !== 'auto' || gap <= 0 || gap > 1500) return;
    this.pace.frames += 1;
    this.pace.total = (this.pace.total || 0) + gap;
    if (this.pace.total < 2600) return;
    const mean = this.pace.total / this.pace.frames;
    Object.assign(this.pace, { frames: 0, total: 0 });
    if (mean <= 38 || this.stage.world.lighter()) {
      this.pace.crawl = 0;
      return;
    }
    // Deux mesures de suite : un chargement passager ne fait pas quitter la 3D.
    this.pace.crawl = mean > 110 ? (this.pace.crawl || 0) + 1 : 0;
    if (this.pace.crawl > 1) {
      this.leave3D();
      this.resetCamera();
      this.resize();
    }
  }

  greet() {
    if (this.stage) this.stage.greeted = 0;
  }

  hitTestHead(clientX, clientY) {
    if (this.mode === 'world') return false;
    const rect = this.canvas.getBoundingClientRect();
    const [x, y] = [clientX - rect.left, clientY - rect.top];
    if (this.stage) return this.stage.headAt(x, y);
    return Boolean(this.head) && Math.hypot(x - this.head.x, y - this.head.y) < this.head.r;
  }

  celebrate() {
    this.celebration = this.time;
  }

  panBy(dx, dy) {
    if (this.stage) {
      this.stage.panBy(dx, dy);
      return;
    }
    this.panTo(this.camera.panX + dx, this.camera.panY + dy);
  }

  // Le décalage part du centre de la carapace ; de près, il laisse atteindre ses bords.
  panTo(panX, panY) {
    const reach = (this.layout?.cityR || 0) * this.camera.zoom;
    const limitX = Math.max(this.width * 0.45, reach);
    const limitY = Math.max(this.height * 0.35, reach * 0.5);
    this.camera.panX = clamp(panX, -limitX, limitX);
    this.camera.panY = clamp(panY, -limitY, limitY);
  }

  maxZoom() {
    const CLOSE = this.stage ? CLOSE_TILE_3D : CLOSE_TILE;
    return Math.max(MAX_ZOOM, CLOSE / (this.layout?.tileW || CLOSE));
  }

  // Fait suivre la case choisie au clavier ou à la manette quand la vue est rapprochée.
  revealTile(x, y) {
    if (!this.layout) return;
    const at = this.tilePosition(x, y);
    const dx = clamp(at.x, this.width * 0.15, this.width * 0.85) - at.x;
    const dy = clamp(at.y, this.height * 0.2, this.height * 0.7) - at.y;
    if (dx || dy) this.panBy(dx, dy);
  }

  // Au doigt, une case de quelques pixels ne se vise pas : on s'approche pour bâtir.
  approach() {
    if (this.layout && this.layout.tileW * this.zoomTarget < 56) {
      this.zoomAnchor = null;
      this.zoomTarget = Math.min(this.maxZoom(), 60 / this.layout.tileW);
    }
  }

  setPointer(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = clientX - rect.left;
    this.pointer.y = clientY - rect.top;
  }

  setZoom(delta, clientX, clientY) {
    this.zoomAnchor = null;
    if (Number.isFinite(clientX)) {
      this.setPointer(clientX, clientY);
      this.zoomAnchor = { ...this.pointer };
    }
    this.zoomTarget = clamp(this.zoomTarget * (delta > 0 ? 0.87 : 1.15), MIN_ZOOM, this.maxZoom());
  }

  applyPinch({ scale, startZoom, startOriginX, startOriginY, startMidX, startMidY, midX, midY }) {
    if (!this.layout) return;
    const newZoom = clamp(startZoom * scale, MIN_ZOOM, this.maxZoom());
    if (this.stage) {
      this.camera.zoom = newZoom;
      this.zoomTarget = newZoom;
      this.stage.pinchTo(newZoom, { startZoom, startMidX, startMidY, midX, midY });
      return;
    }
    const applied = newZoom / startZoom;
    const originX = midX - (startMidX - startOriginX) * applied;
    const originY = midY - (startMidY - startOriginY) * applied;
    this.camera.zoom = newZoom;
    this.zoomTarget = newZoom;
    this.panTo(originX - this.width * CENTER_X, originY + (this.layout.size - 1) * this.layout.tileH * newZoom / 2 - this.height * 0.42);
  }

  recenter() {
    this.stage?.recenter();
    this.camera.panX = 0;
    this.camera.panY = 0;
  }

  resetCamera() {
    this.stage?.recenter();
    this.camera = { zoom: 1, panX: 0, panY: 0 };
    this.zoomTarget = 1;
  }

  hitTestTile(state, clientX, clientY) {
    this.setPointer(clientX, clientY);
    if (this.mode !== 'shell' || !this.layout) return null;
    if (this.stage) return this.stage.tileAt(state, this.pointer.x, this.pointer.y);
    const { originX, originY, tileW, tileH, start, size, zoom, bob } = this.layout;
    const worldX = (this.pointer.x - originX) / zoom;
    const worldY = (this.pointer.y - originY - (bob || 0)) / zoom;
    const localX = (worldY / (tileH / 2) + worldX / (tileW / 2)) / 2;
    const localY = (worldY / (tileH / 2) - worldX / (tileW / 2)) / 2;
    const rx = Math.round(localX);
    const ry = Math.round(localY);
    const x = start + rx;
    const y = start + ry;
    if (rx < 0 || ry < 0 || rx >= size || ry >= size || !isTileActive(state, x, y)) return null;
    const center = this.tilePosition(x, y);
    const dx = Math.abs(this.pointer.x - center.x) / (tileW * zoom / 2);
    const dy = Math.abs(this.pointer.y - center.y) / (tileH * zoom / 2);
    return dx + dy <= 1.08 ? { x, y } : null;
  }

  hitTestEnemy(clientX, clientY) {
    this.setPointer(clientX, clientY);
    let closest = null;
    let distance = 34;
    for (const [uid, position] of this.enemyPositions) {
      const d = Math.hypot(this.pointer.x - position.x, this.pointer.y - position.y);
      if (d < distance) {
        distance = d;
        closest = uid;
      }
    }
    return closest;
  }

  hitTestWorldNode(clientX, clientY) {
    this.setPointer(clientX, clientY);
    if (this.mode !== 'world') return null;
    let closest = null;
    let distance = Infinity;
    for (const [id, position] of this.nodePositions.entries()) {
      const d = Math.hypot(this.pointer.x - position.x, this.pointer.y - position.y);
      if (d < position.radius + 10 && d < distance) {
        distance = d;
        closest = id;
      }
    }
    return closest;
  }

  updateHover(state, clientX, clientY) {
    if (this.mode === 'shell') {
      this.hoverTile = this.hitTestTile(state, clientX, clientY);
      return this.hoverTile;
    }
    this.hoverNodeId = this.hitTestWorldNode(clientX, clientY);
    return this.hoverNodeId;
  }

  render(state, ui, delta = 0.016) {
    this.time += delta;
    this.moving = !ui.reduceMotion;
    this.delta = delta;
    const settling = Math.abs(this.zoomTarget - this.camera.zoom) > 0.002;
    const zoom = settling && delta > 0
      ? lerp(this.camera.zoom, this.zoomTarget, 1 - Math.exp(-delta * 14))
      : this.zoomTarget;
    if (zoom !== this.camera.zoom) {
      // Le point visé reste sous le pointeur pendant le zoom.
      const ratio = zoom / this.camera.zoom;
      const ax = (this.zoomAnchor?.x ?? this.width * CENTER_X) - this.width * CENTER_X;
      const ay = (this.zoomAnchor?.y ?? this.height * 0.42) - this.height * 0.42;
      this.camera.zoom = zoom;
      if (this.stage) this.stage.zoomTo(zoom, this.zoomAnchor);
      else this.panTo(ax + (this.camera.panX - ax) * ratio, ay + (this.camera.panY - ay) * ratio);
    }
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    if (this.stage) {
      this.render3D(state, ui);
      return;
    }
    this.drawOcean(state);
    if (this.mode === 'world') {
      this.drawWorldMap(state, ui);
      drawWeather(this.ctx, this.scene(state));
    }
    else {
      const shake = this.fx.shake(this.time);
      ctx.save();
      ctx.translate(shake.x, shake.y);
      this.drawShellWorld(state, ui);
      ctx.restore();
      this.fx.drawOver(ctx, this.width, this.height);
    }
    this.drawVignette();
  }

  // Le monde 3D peint le décor ; cette toile garde les libellés, les jauges et les impacts.
  render3D(state, ui) {
    const { ctx, stage } = this;
    const { world } = stage;
    const view = { time: this.time, delta: this.delta, moving: this.moving };
    if (this.mode === 'world') {
      // Le premier tracé pose les mondes, le second les habille de leurs noms.
      this.spots = [];
      this.surveyCity(state);
      this.drawWorldMap(state, ui);
      stage.renderMap(state, this.spots, view);
      return;
    }
    this.layout = stage.layout(state, this.camera.zoom, this.delta);
    const city = this.surveyCity(state);
    stage.render(state, ui, { ...view, city, hoverTile: this.hoverTile, events: this.fx.events, wave: this.fx.wave });
    const shake = this.fx.shake(this.time);
    this.backdrop.style.transform = shake.x || shake.y ? `translate(${shake.x}px, ${shake.y}px) scale(1.02)` : '';
    const R = world.radius;
    const center = world.project(0, 0, 0);
    const reach = (k) => Math.abs(world.project(R * k * Math.SQRT1_2, 0, -R * k * Math.SQRT1_2).x - center.x);
    const shellW = reach(1.6) * 2;
    const shellH = shellW * Math.sin(world.pitch);
    const tileW = world.scale * Math.SQRT2;
    for (const cell of city.cells) if (cell.tile.building) cell.position = this.tilePosition(cell.tile.x, cell.tile.y);
    const shown = city.cells.filter(({ tile, position }) => tile.building && position.x > -tileW && position.x < this.width + tileW && position.y > -tileW && position.y < this.height + tileW);
    if (tileW > 26) this.drawSmoke(state, shown, tileW * 0.8);
    this.drawDamage(shown, tileW);
    this.drawCelebration(center.x, center.y, shellW * 0.7, shellH * 0.7);
    // Le nom s'efface dès que la place sert à jouer.
    if (this.width > 560 && !ui.selectedBuildId && !state.combat) this.drawShellLabels(state, this.width / 2, this.height, shellW, shellH);
    if (state.combat) this.drawRaid3D(state, shellW);
    this.fx.update(state.combat, this.enemyPositions, this.delta, center);
    this.fx.drawOver(ctx, this.width, this.height, false);
  }

  drawDamage(cells, tileW) {
    const { ctx } = this;
    const width = clamp(tileW * 0.6, 14, 44);
    for (const { tile: { building }, position: { x, y } } of cells) {
      if (building.hp >= 99) continue;
      const top = y - tileW * 0.75;
      ctx.fillStyle = 'rgba(10,18,20,.8)';
      roundedRect(ctx, x - width / 2 - 1, top - 1, width + 2, 6, 3);
      ctx.fill();
      ctx.fillStyle = building.hp > 50 ? '#a6ce78' : '#e07a62';
      roundedRect(ctx, x - width / 2, top, Math.max(2, width * building.hp / 100), 4, 2);
      ctx.fill();
    }
  }

  drawRaid3D(state, shellW) {
    const { stage } = this;
    const { combat } = state;
    this.enemyPositions.clear();
    for (const enemy of combat.enemies) {
      if (enemy.hp <= 0 || enemy.distance > ARRIVAL) continue;
      const at = stage.raider(enemy, this.time);
      const p = stage.world.project(at.x, at.y + at.size * 0.35, at.z);
      const size = at.size * p.scale;
      const x = clamp(p.x, 34, this.width - 34);
      const y = clamp(p.y, 74 + size, this.height - 24);
      const scale = clamp(size / 40, 0.45, 1.5);
      this.enemyPositions.set(enemy.uid, { x, y, facing: 1, scale });
      if (combat.focusId === enemy.uid) this.drawFocus(x, y, size * 1.1);
      this.drawPlate(enemy, x, y - size * 0.95 - 8, shellW);
    }
  }

  // Image complète de la vue courante, décor 3D et libellés réunis.
  snapshot() {
    if (!this.stage) return this.canvas;
    const image = canvasOf(this.canvas.width, this.canvas.height);
    const ctx = image.getContext('2d');
    ctx.drawImage(this.backdrop, 0, 0, image.width, image.height);
    ctx.drawImage(this.canvas, 0, 0);
    return image;
  }

  drawOcean(state) {
    const scene = this.scene(state);
    drawSea(this.ctx, scene);
    if (this.mode === 'world') drawClouds(this.ctx, scene);
  }

  scene(state) {
    return {
      width: this.width, height: this.height, time: this.time, moving: this.moving,
      dayProgress: state.dayProgress, weather: state.weather,
      tint: this.mode === 'world' ? null : regionOf(state).tint,
    };
  }

  shellLayout(state) {
    const { start, end, size } = activeBounds(state);
    // La tortue garde sa place à l'écran : ce sont les cases qui rapetissent d'âge en âge.
    const tileW = clamp(Math.min(this.width * 0.93, this.height * 1.36) / size, 5, 96);
    const tileH = tileW * 0.50;
    const zoom = this.camera.zoom;
    // Le disque des cases, vu en 2:1, devient un ovale de demi-largeur cityR.
    const cityR = (size / 2 + 0.55) * Math.SQRT1_2 * tileW;
    // The idle bob lives in the layout so hovering and tapping stay aligned with the drawn tiles.
    const bob = Math.sin(this.time * 0.82) * 4;
    const originX = this.width * CENTER_X + this.camera.panX;
    const originY = this.height * 0.42 - (size - 1) * tileH * zoom / 2 + this.camera.panY;
    this.layout = { start, end, size, tileW, tileH, originX, originY, zoom, bob, cityR };
    return this.layout;
  }

  tilePosition(x, y) {
    if (!this.layout) return { x: 0, y: 0 };
    if (this.stage) return this.stage.tile(x, y);
    const { start, tileW, tileH, originX, originY, zoom, bob } = this.layout;
    const rx = x - start;
    const ry = y - start;
    return {
      x: originX + (rx - ry) * tileW / 2 * zoom,
      y: originY + (bob || 0) + (rx + ry) * tileH / 2 * zoom,
    };
  }

  drawShellWorld(state, ui) {
    const ctx = this.ctx;
    const layout = this.shellLayout(state);
    const { size, zoom, cityR } = layout;
    const tileW = layout.tileW * zoom;
    const tileH = layout.tileH * zoom;
    this.enemyPositions.clear();

    // One shared centre for the shell, the city and the raid ring.
    const centerX = layout.originX;
    const centerY = layout.originY + layout.bob + (size - 1) * tileH / 2;
    // Seule la couronne d'écailles dépasse de la cité.
    const shellW = cityR * zoom * 1.12 / 0.53;
    const shellH = cityR * zoom * 0.62 / 0.48;

    // De très près, la cité remplit l'écran : inutile de peindre la tortue dessous.
    const inside = this.coveredByCity(centerX, centerY, cityR * zoom);
    if (!inside) drawShadow(ctx, centerX - shellW * 0.04, centerY + shellH * 0.43 + 26, shellW * 0.68, shellH * 0.25, 0.30);
    // La flotte rentre au port dès l'alerte.
    const fleet = !state.combat && !state.pendingRaid && {
      ships: countBuildings(state, 'harbor') + (state.expeditions?.length || 0),
      blimps: countBuildings(state, 'skyDock'), x: centerX, y: centerY, rx: shellW * 0.5, ry: shellH * 0.46, time: this.time,
      scale: lerp(1, 0.5, state.tier / 4),
    };
    if (fleet) drawFleet(ctx, { ...fleet, layer: 'sea' });
    if (!inside) this.drawTurtleBody(state, centerX, centerY, shellW, shellH);

    const city = this.surveyCity(state);
    const visible = [];
    for (const cell of city.cells) {
      cell.position = this.tilePosition(cell.tile.x, cell.tile.y);
      const { x, y } = cell.position;
      if (x > -tileW && x < this.width + tileW && y > -tileW && y < this.height + tileW * 1.2) visible.push(cell);
    }

    this.drawGround(city, centerX, centerY, tileW, tileH);
    this.drawMarkers(state, ui, tileW, tileH);
    const place = (x, y) => this.tilePosition(x, y);
    const crowd = city.links.length
      ? walkers({ links: city.links, place, tileW, time: this.time, population: state.combat ? 0 : state.population, dayProgress: state.dayProgress })
      : [];
    // Buildings and standing props share one depth order: a tree in front of a house hides its base.
    let passed = 0;
    // De loin, la ville est une image ; seuls les chantiers et les bâtiments touchés vivent par-dessus.
    const far = tileW < 34;
    if (!far) {
      const shown = new Set(visible.map(({ tile }) => tile));
      const streets = city.streets.filter(([a, b]) => shown.has(a) || shown.has(b));
      if (streets.length) drawRoads(ctx, streets, place, tileW);
    } else this.drawSkyline(city, centerX, centerY, tileW, Boolean(ui.selectedBuildId));
    for (const cell of visible) {
      if (far && !(cell.tile.building && (cell.tile.building.hp < 99 || this.time - cell.at < 0.7))) continue;
      const { tile, position: { x, y }, suburb } = cell;
      while (passed < crowd.length && crowd[passed].order < cell.order - 0.3) drawWalker(ctx, crowd[passed++]);
      if (tile.building) this.drawBuilding(tile, x, y, tileW, tileH, cell.at);
      else if (suburb) this.drawSuburb(suburb, x, y, tileW, ui.selectedBuildId ? 0.28 : 1);
      else this.drawTileProps(tile, x, y, tileW, tileH);
    }
    while (passed < crowd.length) drawWalker(ctx, crowd[passed++]);

    const lit = visible.filter(({ tile, suburb }) => tile.building || suburb);
    // Une mégalopole a plus de fenêtres que de halos : au-delà, ils brûleraient l'image.
    const stride = Math.ceil(lit.length / 240);
    const lights = [];
    for (let i = 0; i < lit.length; i += stride) {
      const { tile, position } = lit[i];
      const category = BUILDINGS[tile.building?.id]?.category;
      lights.push({
        x: position.x, y: position.y - tileH * 0.2, radius: tileW * (category === 'monument' ? 1.5 : stride > 1 ? 0.75 : 0.95),
        color: LIGHT_COLORS[category] || '255,186,104',
      });
    }
    this.drawSmoke(state, visible, tileW);
    const scene = { ...this.scene(state), lights };
    gradeScene(ctx, scene);
    if (fleet) drawFleet(ctx, { ...fleet, layer: 'air' });
    drawBirds(ctx, scene);
    drawClouds(ctx, scene);
    drawWeather(ctx, scene);
    this.drawCelebration(centerX, centerY, shellW, shellH);

    // The name plate is scenery for the shell: raiders arriving from the bottom pass in front of it.
    this.drawShellLabels(state, centerX, centerY, shellW, shellH);
    if (state.combat) this.drawCombat(state, centerX, centerY, shellW, shellH);
    this.fx.update(state.combat, this.enemyPositions, this.delta, { x: centerX, y: centerY });
  }

  coveredByCity(x, y, radius) {
    const dx = Math.max(x, this.width - x) / radius;
    const dy = Math.max(y, this.height - y) / (radius * 0.5);
    return Math.hypot(dx, dy) < 0.97;
  }

  // Relève la cité : cases triées en profondeur, constructions récentes, rues et faubourgs.
  // Rues et faubourgs ne sont recalculés que si une construction ou la population change.
  surveyCity(state) {
    const fresh = this.city?.tiles !== state.tiles;
    if (fresh || this.city.tier !== state.tier) {
      const cells = activeTiles(state).map((tile) => ({ tile, order: tile.x + tile.y, kind: null, at: -9, suburb: null }));
      cells.sort((a, b) => a.order - b.order || a.tile.x - b.tile.x);
      this.city = { tiles: state.tiles, tier: state.tier, cells, links: [], streets: [], version: 0, people: -1 };
    }
    const { city } = this;
    let changed = city.version === 0;
    for (const cell of city.cells) {
      const { building } = cell.tile;
      const kind = building ? `${building.id}:${building.level || 1}` : '';
      // Réparé : le bâtiment se redresse comme s'il sortait de terre.
      const broken = building?.hp < 60;
      if (cell.broken && !broken && cell.kind === kind && kind) cell.at = this.time;
      cell.broken = broken;
      if (cell.kind === kind) continue;
      // Un bâtiment neuf ou promu sort de terre ; ceux d'une partie chargée sont déjà là.
      if (cell.kind !== null && kind) cell.at = this.time;
      cell.kind = kind;
      changed = true;
    }
    // Par paliers dans les grandes villes : la vue d'ensemble n'est pas repeinte à chaque naissance.
    const step = state.population > 100 ? 20 : 1;
    const people = Math.floor(state.population / step) * step;
    if (changed || people !== city.people) {
      const homes = suburbs(city.cells.map(({ tile }) => tile), people, state.tier);
      const key = homes.size;
      if (changed || key !== city.homes) {
        for (const cell of city.cells) cell.suburb = homes.get(cell.tile) || null;
        const tiles = city.cells.map(({ tile }) => tile);
        city.links = cityLinks(tiles);
        city.streets = homes.size ? cityLinks(tiles, (tile) => tile.building || homes.has(tile), false) : city.links;
        city.homes = key;
        city.version += 1;
      }
      city.people = people;
    }
    return city;
  }

  drawCelebration(x, y, shellW, shellH) {
    const age = this.time - (this.celebration ?? -99);
    if (age > 3.6 || !this.moving) return;
    const ctx = this.ctx;
    const t = age / 3.6;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let ring = 0; ring < 3; ring += 1) {
      const life = clamp(t * 1.5 - ring * 0.18, 0, 1);
      ctx.globalAlpha = Math.sin(life * Math.PI) * 0.6;
      ctx.strokeStyle = '#ffdf95';
      ctx.lineWidth = 7 * (1 - life) + 1;
      ctx.beginPath();
      ctx.ellipse(x, y, shellW * (0.3 + life * 0.55), shellH * (0.3 + life * 0.55), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 70; i += 1) {
      const angle = i * 2.399;
      const reach = Math.sqrt((i + 1) / 70);
      const life = clamp(t * 1.4 - (i % 7) * 0.05, 0, 1);
      ctx.globalAlpha = Math.sin(life * Math.PI) * 0.9;
      ctx.fillStyle = i % 3 ? '#ffe6a6' : '#9ff0dc';
      ctx.beginPath();
      ctx.arc(x + Math.cos(angle) * reach * shellW * 0.5, y + Math.sin(angle) * reach * shellH * 0.42 - life * 150, 1.4 + (i % 4) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  softPuff() {
    if (!this.puff) {
      this.puff = canvasOf(48, 48);
      const ctx = this.puff.getContext('2d');
      const glow = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
      glow.addColorStop(0, 'rgba(236,238,230,1)');
      glow.addColorStop(1, 'rgba(236,238,230,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 48, 48);
    }
    return this.puff;
  }

  drawSmoke(state, cells, tileW) {
    const ctx = this.ctx;
    const scale = clamp(tileW / 64, 0.1, 1.22);
    const wind = weatherLook(state.weather).wind;
    const hearths = cells.filter(({ tile }) => ['home', 'workshop', 'healer'].includes(tile.building?.id));
    const stride = Math.ceil(hearths.length / 40);
    const soft = this.softPuff();
    ctx.save();
    for (let i = 0; i < hearths.length; i += stride) {
      const { tile, position } = hearths[i];
      for (let puff = 0; puff < 4; puff += 1) {
        const life = (this.time * 0.22 + puff / 4 + tile.x * 0.13 + tile.y * 0.29) % 1;
        ctx.globalAlpha = Math.sin(life * Math.PI) * 0.42;
        const r = (3 + life * 10) * scale;
        ctx.drawImage(soft, position.x + (11 + life * 9 * wind) * scale - r, position.y - (28 + life * 30) * scale - r, r * 2, r * 2);
      }
    }
    ctx.restore();
  }

  drawTurtleBody(state, cx, cy, shellW, shellH) {
    const ctx = this.ctx;
    const tier = state.tier;
    const breath = 1 + Math.sin(this.time * 0.72) * 0.01;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(breath, breath);
    this.head = { x: cx + shellW * 0.62, y: cy, r: Math.max(26, shellW * 0.15) };
    drawTurtle(ctx, { shellW, shellH, tier, time: this.time, tuck: state.combat?.shellTime > 0 ? 1 : 0 });
    ctx.restore();
  }

  // Image centrée sur la carapace, repeinte seulement si sa clé change. Déplacer la vue ne la
  // repeint pas ; pendant un zoom, elle est mise à l'échelle jusqu'à l'arrêt.
  drawLayer(name, key, x, y, tileW, paint, rise = 0) {
    const settled = this.camera.zoom === this.zoomTarget;
    let layer = this.layers.get(name);
    if (layer?.key !== key || (settled && layer.tileW !== tileW)) {
      const radius = this.layout.cityR / this.layout.tileW * tileW + 6;
      const top = radius * 0.5 + 3 + rise;
      const height = radius * 1.12 + rise;
      const density = Math.min(this.dpr, LAYER_LIMIT / (radius * 2));
      const canvas = layer?.canvas || document.createElement('canvas');
      canvas.width = Math.ceil(radius * 2 * density);
      canvas.height = Math.ceil(height * density);
      const scene = this.ctx;
      this.ctx = canvas.getContext('2d');
      this.ctx.setTransform(density, 0, 0, density, radius * density, top * density);
      try {
        paint(this.ctx, tileW);
      } finally {
        this.ctx = scene;
      }
      layer = { key, canvas, tileW, radius, height, top };
      this.layers.set(name, layer);
    }
    const scale = tileW / layer.tileW;
    this.ctx.drawImage(layer.canvas, x - layer.radius * scale, y - layer.top * scale, layer.radius * 2 * scale, layer.height * scale);
  }

  // Position d'une case par rapport au centre de la carapace.
  fromCenter(tile, tileW) {
    const middle = (this.layout.start + this.layout.end) / 2;
    const rx = tile.x - middle;
    const ry = tile.y - middle;
    return { x: (rx - ry) * tileW / 2, y: (rx + ry) * tileW / 4 };
  }

  drawGround(city, x, y, tileW) {
    this.drawLayer('ground', `${this.dpr}|${this.cityId(city)}`, x, y, tileW, (ctx) => {
      const radius = this.layout.cityR / this.layout.tileW * tileW;
      const plateau = (dy, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(0, dy, radius, radius * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
      };
      const depth = Math.max(3, radius * 0.045);
      for (let step = 6; step > 0; step -= 1) plateau(depth * step / 6, step % 2 ? '#4d4a35' : '#625c42');
      plateau(0, TERRAIN_COLORS.grass.top);
      for (const { tile } of city.cells) {
        const at = this.fromCenter(tile, tileW);
        this.drawTileBase(tile, at.x, at.y, tileW, tileW / 2);
      }
      ctx.strokeStyle = 'rgba(238,226,178,.55)';
      ctx.lineWidth = Math.max(1, radius * 0.006);
      ctx.beginPath();
      ctx.ellipse(0, 0, radius, radius * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  // Deux parties de même âge ont des sols différents : chaque tableau de cases a son numéro.
  cityId(city) {
    city.id ??= (this.cityCount = (this.cityCount || 0) + 1);
    return city.id;
  }

  drawSkyline(city, x, y, tileW, building) {
    this.drawLayer('skyline', `${this.dpr}|${this.cityId(city)}|${city.version}|${building}`, x, y, tileW, (ctx) => {
      if (city.streets.length) drawRoads(ctx, city.streets, (tx, ty) => this.fromCenter({ x: tx, y: ty }, tileW), tileW);
      for (const cell of city.cells) {
        const { tile, suburb } = cell;
        const { x: tx, y: ty } = this.fromCenter(tile, tileW);
        if (tile.building) this.drawBuilding({ ...tile, building: { ...tile.building, hp: 100 } }, tx, ty, tileW, tileW / 2, -9);
        else if (suburb) this.drawSuburb(suburb, tx, ty, tileW, building ? 0.28 : 1);
        else this.drawTileProps(tile, tx, ty, tileW, tileW / 2);
      }
    }, tileW * 1.2);
  }

  drawTileBase(tile, x, y, tileW, tileH) {
    const ctx = this.ctx;
    const colors = TERRAIN_COLORS[tile.terrain] || TERRAIN_COLORS.grass;
    ctx.beginPath();
    ctx.moveTo(x, y - tileH / 2);
    ctx.lineTo(x + tileW / 2, y);
    ctx.lineTo(x, y + tileH / 2);
    ctx.lineTo(x - tileW / 2, y);
    ctx.closePath();
    ctx.fillStyle = colors.top;
    ctx.fill();
    groundTexture(ctx, x, y, tileW, tileH);
    ctx.globalAlpha = 0.20;
    ctx.fillStyle = colors.accent;
    const textureSeed = (tile.x * 31 + tile.y * 17) % 7;
    for (let i = 0; i < 3; i += 1) {
      const tx = x + ((textureSeed + i * 2) % 7 - 3) * tileW * 0.055;
      const ty = y + ((textureSeed * 2 + i * 3) % 5 - 2) * tileH * 0.08;
      ctx.beginPath();
      ctx.arc(tx, ty, Math.max(0.7, tileW * 0.012), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.drawTerrainSurface(tile, x, y, tileW, tileH);

    ctx.strokeStyle = 'rgba(18, 39, 34, .13)';
    ctx.lineWidth = Math.min(0.8, tileW * 0.02);
    ctx.beginPath();
    ctx.moveTo(x, y - tileH / 2);
    ctx.lineTo(x + tileW / 2, y);
    ctx.lineTo(x, y + tileH / 2);
    ctx.lineTo(x - tileW / 2, y);
    ctx.closePath();
    ctx.stroke();
  }

  drawMarkers(state, ui, tileW, tileH) {
    const ctx = this.ctx;
    // Chantier : les terrains possibles s'éclairent.
    const allowed = BUILDINGS[ui.selectedBuildId]?.allowed;
    if (allowed) {
      ctx.fillStyle = `rgba(150,240,165,${0.26 + Math.sin(this.time * 3) * 0.06})`;
      ctx.beginPath();
      for (const { tile, position: { x, y } } of this.city.cells) {
        if (tile.building || !allowed.includes(tile.terrain)) continue;
        ctx.moveTo(x, y - tileH * 0.44);
        ctx.lineTo(x + tileW * 0.44, y);
        ctx.lineTo(x, y + tileH * 0.44);
        ctx.lineTo(x - tileW * 0.44, y);
      }
      ctx.fill();
    }
    for (const target of [this.hoverTile, ui.selectedTile]) {
      if (!target || !isTileActive(state, target.x, target.y)) continue;
      const { x, y } = this.tilePosition(target.x, target.y);
      const selected = target === ui.selectedTile;
      const hovered = this.hoverTile?.x === target.x && this.hoverTile?.y === target.y;
      let stroke = selected ? '#f1d589' : 'rgba(233,246,224,.72)';
      if (ui.selectedBuildId && hovered) {
        // The preview follows the real placement rules, not just the terrain filter.
        stroke = validateBuild(state, ui.selectedBuildId, target.x, target.y).ok ? '#bce791' : '#e4877f';
      }
      ctx.strokeStyle = stroke;
      ctx.lineWidth = selected ? 2.5 : 1.8;
      ctx.beginPath();
      ctx.moveTo(x, y - tileH / 2);
      ctx.lineTo(x + tileW / 2, y);
      ctx.lineTo(x, y + tileH / 2);
      ctx.lineTo(x - tileW / 2, y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  drawTerrainSurface(tile, x, y, tileW, tileH) {
    const ctx = this.ctx;
    const seed = (tile.x * 13 + tile.y * 29) % 5;
    if (tile.terrain === 'fertile') {
      // Furrows read as worked soil even before a farm is built.
      ctx.save();
      ctx.lineCap = 'round';
      for (let row = -1; row <= 1; row += 1) {
        const offset = row * tileW * 0.13 + (seed - 2) * tileW * 0.012;
        ctx.strokeStyle = `rgba(198, 188, 122, ${0.30 - Math.abs(row) * 0.06})`;
        ctx.lineWidth = Math.max(0.9, tileW * 0.016);
        ctx.beginPath();
        ctx.moveTo(x - tileW * 0.24 + offset, y + tileH * 0.12);
        ctx.lineTo(x - tileW * 0.02 + offset, y - tileH * 0.06);
        ctx.stroke();
      }
      ctx.restore();
    } else if (tile.terrain === 'spring') {
      ctx.fillStyle = 'rgba(14, 55, 60, .55)';
      ctx.beginPath();
      ctx.ellipse(x, y, tileW * 0.23, tileH * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(112, 208, 201, .78)';
      ctx.beginPath();
      ctx.ellipse(x, y, tileW * 0.17, tileH * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(200, 246, 234, .45)';
      ctx.lineWidth = Math.max(0.8, tileW * 0.012);
      ctx.beginPath();
      ctx.ellipse(x, y, tileW * 0.18, tileH * 0.19, 0, Math.PI * 0.85, Math.PI * 1.85);
      ctx.stroke();
    } else if (tile.terrain === 'grass') {
      ctx.strokeStyle = 'rgba(108, 168, 120, .38)';
      ctx.lineWidth = Math.max(0.8, tileW * 0.012);
      for (let blade = 0; blade < 2; blade += 1) {
        const bx = x + ((seed + blade * 3) % 5 - 2) * tileW * 0.07;
        const by = y + ((seed + blade) % 3 - 1) * tileH * 0.09;
        ctx.beginPath();
        ctx.moveTo(bx, by + tileH * 0.05);
        ctx.lineTo(bx + tileW * 0.02, by - tileH * 0.04);
        ctx.stroke();
      }
      if (seed < 2) {
        for (let flower = 0; flower < 4; flower += 1) {
          ctx.fillStyle = ['#f4e7a8', '#f3b7b0', '#fdfbee'][(seed + flower) % 3];
          ctx.beginPath();
          ctx.arc(x + ((flower * 5 + seed) % 7 - 3) * tileW * 0.06, y + ((flower * 3 + seed) % 5 - 2) * tileH * 0.09, Math.max(0.7, tileW * 0.014), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  drawTileProps(tile, x, y, tileW, tileH) {
    if (!['forest', 'rock', 'ridge'].includes(tile.terrain)) return;
    const seed = (tile.x * 37 + tile.y * 53) % 5;
    if (tileW < 34) {
      // De loin, le balancement des arbres ne se voit pas : une image suffit.
      this.stamp(this.sprite(`${tile.terrain}|${seed}`, tileW / 64, () => this.paintProps(tile.terrain, seed, 0, 0, 64, 32)), x, y, tileW / 64);
      return;
    }
    this.paintProps(tile.terrain, seed, x, y, tileW, tileH);
  }

  drawSuburb({ style, variant }, x, y, tileW, alpha) {
    const scale = tileW / 64;
    this.ctx.globalAlpha = alpha;
    this.stamp(this.sprite(`faubourg|${style}|${variant}`, scale, () => paintSuburb(this.ctx, style, variant), 4), x, y - tileW * 0.04, scale);
    this.ctx.globalAlpha = 1;
  }

  stamp(image, x, y, scale) {
    this.ctx.drawImage(image, x - SPRITE_BOX.x * scale, y - SPRITE_BOX.y * scale, SPRITE_BOX.width * scale, SPRITE_BOX.height * scale);
  }

  paintProps(terrain, seed, x, y, tileW, tileH) {
    if (terrain === 'forest') {
      const trees = [
        { dx: -0.15, dy: -0.03, size: 0.20 },
        { dx: 0.04, dy: 0.03, size: 0.15 },
        { dx: 0.15, dy: -0.06, size: 0.12 },
      ];
      for (let index = 0; index < trees.length; index += 1) {
        const tree = trees[index];
        const jitter = ((seed + index * 2) % 3 - 1) * 0.014;
        const tx = x + (tree.dx + jitter) * tileW;
        const ty = y + (tree.dy + jitter) * tileH;
        const size = tileW * tree.size;
        this.drawPropShadow(tx, ty + size * 0.40, size * 0.36, size * 0.15);
        this.drawMiniTree(tx, ty, size);
      }
    } else if (terrain === 'rock') {
      const size = tileW * 0.19;
      this.drawPropShadow(x + tileW * 0.03, y + tileH * 0.17, size * 0.45, size * 0.18);
      this.drawRock(x + tileW * 0.02, y, size);
    } else if (terrain === 'ridge') {
      const size = tileW * 0.20;
      this.drawPropShadow(x - tileW * 0.03, y + tileH * 0.20, size * 0.62, size * 0.20);
      this.drawRock(x - tileW * 0.09, y, size);
      this.drawRock(x + tileW * 0.10, y + tileH * 0.03, size * 0.7);
    }
  }

  drawPropShadow(x, y, rx, ry) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8, 24, 22, .28)';
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(1, rx), Math.max(0.8, ry), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawMiniTree(x, y, size) {
    drawTree(this.ctx, x, y, size, Math.sin(this.time * 1.3 + x * 0.05) * 0.05);
  }

  drawRock(x, y, size) {
    drawBoulder(this.ctx, x, y, size);
  }

  drawBuilding(tile, x, y, tileW, tileH, bornAt) {
    const ctx = this.ctx;
    const data = BUILDINGS[tile.building.id];
    if (!data) return;
    const scale = clamp(tileW / 64, 0.07, 1.22);
    const hp = clamp(tile.building.hp / 100, 0, 1);
    const baseY = y - tileH * 0.08;
    const color = CATEGORY_COLORS[data.category] || '#b8a982';

    ctx.save();
    ctx.translate(x, baseY);
    const age = this.time - bornAt;
    if (age < 0.7 && this.moving) {
      // Rebond court et couronne de poussière.
      const t = age / 0.7;
      ctx.fillStyle = `rgba(226,206,160,${0.5 * (1 - t)})`;
      for (let i = 0; i < 9; i += 1) {
        const angle = i * 0.698;
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * tileW * (0.2 + t * 0.36), Math.sin(angle) * tileH * (0.2 + t * 0.36), tileW * 0.07 * (1 - t * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      const pop = 1 - Math.exp(-6 * t) * Math.cos(t * 9);
      ctx.scale(1 + (1 - pop) * 0.25, Math.max(0.05, pop));
    }
    ctx.scale(scale, scale);
    ctx.globalAlpha = 0.58 + hp * 0.42;
    const id = tile.building.id;
    const sprite = this.buildingSprite(id, color, scale);
    ctx.drawImage(sprite, -SPRITE_BOX.x, -SPRITE_BOX.y, SPRITE_BOX.width, SPRITE_BOX.height);

    // Rangs : un chevron doré par rang gagné, au pied du bâtiment.
    for (let rank = 1; rank < (tile.building.level || 1); rank += 1) {
      const px = (rank - tile.building.level / 2) * 11;
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#f1d589';
      ctx.strokeStyle = '#1c2a22';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(px - 5, 19);
      ctx.lineTo(px, 13);
      ctx.lineTo(px + 5, 19);
      ctx.lineTo(px, 17);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
    }

    if (hp < 0.99) {
      const barTop = BUILDING_TOP[id] ?? -32;
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(10,18,20,.78)';
      roundedRect(ctx, -19, barTop, 38, 5, 2.5);
      ctx.fill();
      ctx.fillStyle = hp > 0.5 ? '#a6ce78' : '#d47f6d';
      roundedRect(ctx, -18, barTop + 1, 36 * hp, 3, 1.5);
      ctx.fill();
    }
    ctx.restore();
  }

  buildingSprite(id, color, scale) {
    return this.sprite(id, scale, () => this.paintBuilding(id, color), 6);
  }

  sprite(name, scale, paint, relief = 0) {
    // Zoom is continuous: quarter steps keep the cache small and the edges sharp.
    const density = Math.max(0.25, Math.ceil(scale * this.dpr * 4) / 4);
    const key = `${name}|${density}`;
    const cached = this.sprites.get(key);
    if (cached && (!LIVE_BUILDINGS.has(name) || this.time - cached.at < 0.12)) return cached.image;
    if (this.sprites.size > 260) this.sprites.clear();
    const flat = document.createElement('canvas');
    flat.width = Math.ceil(SPRITE_BOX.width * density);
    flat.height = Math.ceil(SPRITE_BOX.height * density);
    const scene = this.ctx;
    this.ctx = flat.getContext('2d');
    this.ctx.setTransform(density, 0, 0, density, SPRITE_BOX.x * density, SPRITE_BOX.y * density);
    try {
      paint();
    } finally {
      this.ctx = scene;
    }
    const image = relief ? sculpt(flat, relief * density) : flat;
    if (relief) {
      // L'ombre portée fait partie de l'image : un seul tracé par bâtiment et par trame.
      const ctx = image.getContext('2d');
      ctx.setTransform(density, 0, 0, density, SPRITE_BOX.x * density, SPRITE_BOX.y * density);
      ctx.globalCompositeOperation = 'destination-over';
      drawShadow(ctx, 9, 11, 31, 10, 0.42);
    }
    this.sprites.set(key, { image, at: this.time });
    return image;
  }

  paintBuilding(id, color) {
    if (id === 'home') this.drawHouse(color);
    else if (id === 'farm') this.drawFarm(color);
    else if (id === 'lumberCamp') this.drawLumber(color);
    else if (id === 'quarry') this.drawQuarry(color);
    else if (id === 'well') this.drawWell(color);
    else if (id === 'watchtower') this.drawTower(color, false);
    else if (id === 'market') this.drawMarket(color, false);
    else if (id === 'harbor') this.drawHarbor(color);
    else if (id === 'palisade') this.drawWall(color, false);
    else if (id === 'healer') this.drawHealer(color);
    else if (id === 'workshop') this.drawWorkshop(color);
    else if (id === 'ballista') this.drawBallista(color, false);
    else if (id === 'skyDock') this.drawSkyDock(color);
    else if (id === 'reservoir') this.drawReservoir(color);
    else if (id === 'academy') this.drawAcademy(color);
    else if (id === 'temple') this.drawTemple(color, false);
    else if (id === 'aerie') this.drawAerie(color);
    else if (id === 'stoneWall') this.drawWall(color, true);
    else if (id === 'greatMarket') this.drawMarket(color, true);
    else if (id === 'worldRoot') this.drawWorldRoot(color);
    else if (id === 'citadel') this.drawCitadel(color);
    else if (id === 'stormCannon') this.drawBallista(color, true);
    else if (id === 'grandSanctuary') this.drawTemple(color, true);
    else if (id === 'worldGate') this.drawWorldGate(color);
  }

  drawHouse(color) {
    const ctx = this.ctx;
    ctx.fillStyle = '#d5c69c';
    ctx.fillRect(-14, -10, 28, 22);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-18, -9);
    ctx.lineTo(0, -25);
    ctx.lineTo(18, -9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4f3827';
    ctx.fillRect(-4, 1, 8, 11);
    ctx.fillStyle = '#8eb6ad';
    ctx.fillRect(7, -4, 5, 6);
    ctx.fillStyle = '#6a5036';
    ctx.fillRect(9, -25, 4, 10);
  }

  drawFarm(color) {
    const ctx = this.ctx;
    ctx.fillStyle = '#4c5b31';
    ctx.beginPath();
    ctx.ellipse(0, 5, 25, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    for (let i = -16; i <= 16; i += 8) {
      ctx.beginPath();
      ctx.moveTo(i, -2);
      ctx.lineTo(i + 5, 11);
      ctx.stroke();
    }
    ctx.fillStyle = '#d0b97c';
    ctx.fillRect(-8, -13, 16, 14);
    ctx.fillStyle = '#805a3f';
    ctx.beginPath();
    ctx.moveTo(-11, -12);
    ctx.lineTo(0, -22);
    ctx.lineTo(11, -12);
    ctx.closePath();
    ctx.fill();
  }

  drawLumber(color) {
    this.drawMiniTree(-8, -4, 20);
    this.drawMiniTree(7, -1, 17);
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.fillRect(-18, 7, 36, 7);
    ctx.strokeStyle = '#3e3228';
    ctx.lineWidth = 2;
    ctx.strokeRect(-18, 7, 36, 7);
  }

  drawQuarry(color) {
    const ctx = this.ctx;
    this.drawRock(-8, 3, 20);
    this.drawRock(8, 5, 16);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(0, 10);
    ctx.moveTo(-8, -14);
    ctx.lineTo(8, -14);
    ctx.stroke();
  }

  drawWell(color) {
    const ctx = this.ctx;
    ctx.fillStyle = '#6f7772';
    ctx.beginPath();
    ctx.ellipse(0, 4, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c6f7a';
    ctx.beginPath();
    ctx.ellipse(0, 2, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.lineTo(-13, -20);
    ctx.lineTo(13, -20);
    ctx.lineTo(13, 0);
    ctx.stroke();
  }

  drawTower(color, heavy) {
    const ctx = this.ctx;
    ctx.fillStyle = '#8f8d7f';
    ctx.fillRect(-11, -20, 22, 32);
    ctx.fillStyle = color;
    ctx.fillRect(-15, -27, 30, 9);
    for (let i = -13; i <= 9; i += 11) ctx.fillRect(i, -33, 7, 7);
    ctx.fillStyle = '#243334';
    ctx.fillRect(-4, -8, 8, 20);
    if (heavy) {
      ctx.strokeStyle = '#d7c87f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(20, -38);
      ctx.stroke();
    }
  }

  drawMarket(color, large) {
    const ctx = this.ctx;
    const w = large ? 25 : 19;
    ctx.fillStyle = '#d4c392';
    ctx.fillRect(-w, -5, w * 2, 17);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-w - 4, -4);
    ctx.lineTo(0, large ? -28 : -22);
    ctx.lineTo(w + 4, -4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#eee2b7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-w * 0.45, -6);
    ctx.lineTo(0, large ? -28 : -22);
    ctx.lineTo(w * 0.45, -6);
    ctx.stroke();
  }

  drawHarbor(color) {
    const ctx = this.ctx;
    ctx.fillStyle = '#6c5138';
    ctx.fillRect(-23, 4, 46, 8);
    ctx.fillRect(-18, -2, 4, 16);
    ctx.fillRect(14, -2, 4, 16);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-5, 5);
    ctx.lineTo(-5, -25);
    ctx.lineTo(16, -9);
    ctx.lineTo(-5, -9);
    ctx.stroke();
    ctx.fillStyle = '#d4c991';
    ctx.beginPath();
    ctx.moveTo(-4, -23);
    ctx.lineTo(13, -10);
    ctx.lineTo(-4, -10);
    ctx.closePath();
    ctx.fill();
  }

  drawWall(color, stone) {
    const ctx = this.ctx;
    ctx.fillStyle = stone ? '#777d79' : '#6a5035';
    ctx.fillRect(-27, -5, 54, 14);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    for (let i = -24; i <= 24; i += stone ? 12 : 8) {
      ctx.beginPath();
      ctx.moveTo(i, -12);
      ctx.lineTo(i, 10);
      ctx.stroke();
    }
    if (stone) {
      ctx.fillStyle = '#8e958e';
      for (let i = -26; i < 26; i += 13) ctx.fillRect(i, -12, 11, 7);
    }
  }

  drawHealer(color) {
    this.drawHouse(color);
    const ctx = this.ctx;
    ctx.fillStyle = '#d8eee0';
    ctx.fillRect(-3, -14, 6, 18);
    ctx.fillRect(-9, -8, 18, 6);
  }

  drawWorkshop(color) {
    const ctx = this.ctx;
    ctx.fillStyle = '#777a76';
    ctx.fillRect(-19, -12, 38, 24);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-23, -11);
    ctx.lineTo(-8, -24);
    ctx.lineTo(4, -11);
    ctx.lineTo(15, -22);
    ctx.lineTo(23, -11);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#343b3b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 4, 6, 0, Math.PI * 2);
    ctx.stroke();
    for (let tooth = 0; tooth < 6; tooth += 1) {
      const angle = (tooth * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 8.4, Math.sin(angle) * 8.4 + 4);
      ctx.lineTo(Math.cos(angle) * 11, Math.sin(angle) * 11 + 4);
      ctx.stroke();
    }
  }

  drawBallista(color, storm) {
    const ctx = this.ctx;
    ctx.fillStyle = '#5d4e3a';
    ctx.fillRect(-18, 7, 36, 6);
    ctx.strokeStyle = color;
    ctx.lineWidth = storm ? 6 : 4;
    ctx.beginPath();
    ctx.moveTo(-16, -2);
    ctx.quadraticCurveTo(0, -22, 16, -2);
    ctx.stroke();
    ctx.strokeStyle = storm ? '#c6e7dc' : '#d8c99a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-1, 10);
    ctx.lineTo(20, -22);
    ctx.stroke();
    if (storm) {
      ctx.fillStyle = 'rgba(178,231,226,.8)';
      ctx.beginPath();
      ctx.arc(19, -22, 6 + Math.sin(this.time * 5) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawSkyDock(color) {
    const ctx = this.ctx;
    this.drawTower(color, false);
    ctx.strokeStyle = '#d9e4d2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(26, -40);
    ctx.lineTo(18, -23);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(26, -40);
    ctx.lineTo(30, -26);
    ctx.lineTo(18, -23);
    ctx.closePath();
    ctx.fill();
  }

  drawReservoir(color) {
    const ctx = this.ctx;
    ctx.fillStyle = '#737d78';
    ctx.beginPath();
    ctx.ellipse(0, 3, 22, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4fa0a5';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 20, Math.PI, Math.PI * 2);
    ctx.stroke();
  }

  drawAcademy(color) {
    const ctx = this.ctx;
    ctx.fillStyle = '#d1c9a8';
    ctx.beginPath();
    ctx.moveTo(-22, -9);
    ctx.lineTo(0, -25);
    ctx.lineTo(22, -9);
    ctx.closePath();
    ctx.fill();
    for (let i = -15; i <= 15; i += 10) ctx.fillRect(i - 2, -8, 4, 20);
    ctx.fillStyle = color;
    ctx.fillRect(-23, 10, 46, 5);
  }

  drawTemple(color, grand) {
    const ctx = this.ctx;
    ctx.fillStyle = grand ? '#e1d6b1' : '#c9c2a5';
    const width = grand ? 27 : 22;
    ctx.beginPath();
    ctx.moveTo(-width, -8);
    ctx.lineTo(0, grand ? -32 : -26);
    ctx.lineTo(width, -8);
    ctx.closePath();
    ctx.fill();
    for (let i = -16; i <= 16; i += 8) ctx.fillRect(i - 2, -7, 4, 20);
    ctx.fillStyle = color;
    ctx.fillRect(-width - 2, 11, (width + 2) * 2, 5);
    ctx.globalAlpha *= 0.75;
    ctx.fillStyle = '#d7c8ff';
    ctx.beginPath();
    ctx.arc(0, grand ? -36 : -30, grand ? 8 : 5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawAerie(color) {
    const ctx = this.ctx;
    ctx.strokeStyle = '#6b5139';
    ctx.lineWidth = 4;
    for (let i = 0; i < 7; i += 1) {
      const angle = (Math.PI * 2 * i) / 7;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 8, Math.sin(angle) * 4);
      ctx.lineTo(Math.cos(angle) * 23, Math.sin(angle) * 11);
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 2, 17, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d8e4dc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, -7);
    ctx.quadraticCurveTo(-18, -24, -28, -10);
    ctx.moveTo(4, -7);
    ctx.quadraticCurveTo(18, -24, 28, -10);
    ctx.stroke();
  }

  drawWorldRoot(color) {
    const ctx = this.ctx;
    ctx.strokeStyle = '#6c5138';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.quadraticCurveTo(-6, -3, 0, -24);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.quadraticCurveTo(i * 9, -22 - Math.abs(i) * 3, i * 13, -28);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(199,174,239,.75)';
    ctx.beginPath();
    ctx.arc(0, -27, 10 + Math.sin(this.time * 2) * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawCitadel(color) {
    const ctx = this.ctx;
    ctx.fillStyle = '#a8a38f';
    ctx.fillRect(-24, -11, 48, 24);
    ctx.fillRect(-19, -31, 12, 30);
    ctx.fillRect(7, -31, 12, 30);
    ctx.fillRect(-6, -40, 12, 39);
    ctx.fillStyle = color;
    ctx.fillRect(-22, -35, 18, 7);
    ctx.fillRect(4, -35, 18, 7);
    ctx.fillRect(-9, -45, 18, 7);
    ctx.fillStyle = '#2d3435';
    ctx.fillRect(-4, 2, 8, 11);
  }

  drawWorldGate(color) {
    const ctx = this.ctx;
    ctx.strokeStyle = '#777f7b';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, -6, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -6, 15 + Math.sin(this.time * 2.5) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(138,220,218,.22)';
    ctx.beginPath();
    ctx.arc(0, -6, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  drawCombat(state, centerX, centerY, shellW, shellH) {
    const ctx = this.ctx;
    const combat = state.combat;
    const tileW = this.layout.tileW * this.layout.zoom;
    // Raids travel between an outer ring and the shell rim, which is where they actually breach.
    const rimX = shellW * 0.50;
    const rimY = shellH * 0.46;
    const outerX = shellW * 0.74;
    const outerY = shellH * 0.58;
    const spawnDistance = 1.20;
    const breachDistance = 0.14;
    this.enemyPositions.clear();
    this.fx.drawUnder(ctx, { x: centerX, y: centerY, rx: rimX, ry: rimY, time: this.time });
    if (combat.shellTime > 0) this.drawShield(centerX, centerY, rimX * 1.03, rimY * 1.03);

    for (const enemy of combat.enemies) {
      if (enemy.hp <= 0 || enemy.distance > ARRIVAL) continue;
      const wobble = Math.sin(this.time * 3 + enemy.angle * 2) * 5;
      const approach = clamp((enemy.distance - breachDistance) / (spawnDistance - breachDistance), 0, 1);
      const radiusX = rimX + (outerX - rimX) * approach;
      const radiusY = rimY + (outerY - rimY) * approach;
      const lane = (enemy.laneOffset || 0) * shellW * 0.10;
      const tangentX = -Math.sin(enemy.angle) * radiusX;
      const tangentY = Math.cos(enemy.angle) * radiusY * 0.6;
      const tangentLength = Math.hypot(tangentX, tangentY) || 1;
      const x = centerX + Math.cos(enemy.angle) * radiusX + tangentX / tangentLength * lane;
      const y = centerY + Math.sin(enemy.angle) * radiusY + tangentY / tangentLength * lane
        + (enemy.type === 'air' ? -35 + wobble : wobble * 0.25);
      // Une petite carapace (téléphone) reçoit des assaillants à sa mesure.
      const scale = clamp(0.70 + (1 - approach) * 0.36, 0.70, 1.06) * clamp(shellW / 520, 0.72, 1.3) * lerp(1, 0.72, state.tier / 4);
      // Keep the whole badge on screen: a raid that spawns half outside the
      // canvas cannot be identified at the moment it matters.
      const bulk = enemy.captain ? 1.5 : 1;
      const padX = 38 * scale * bulk + 3;
      const padTop = 42 * scale * bulk + 76;
      const padBottom = 16 * scale + 6;
      const shownX = clamp(x, padX, this.width - padX);
      const shownY = clamp(y, padTop, this.height - padBottom);
      const facing = Math.cos(enemy.angle) > 0 ? -1 : 1;
      this.enemyPositions.set(enemy.uid, { x: shownX, y: shownY, facing, scale });
      const focused = combat.focusId === enemy.uid;

      if (enemy.type === 'air') drawShadow(ctx, shownX, shownY + 40, 32 * scale * bulk, 9 * scale * bulk, 0.26);
      if (focused) {
        this.drawFocus(shownX, shownY, 40 * scale * bulk);
      }
      drawRaider(ctx, enemy, { x: shownX, y: shownY, scale, time: this.time, facing });
      if (enemy.hitFlash > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.45;
        drawRaider(ctx, enemy, { x: shownX, y: shownY, scale, time: this.time, facing });
        ctx.restore();
      }

      this.drawPlate(enemy, shownX, shownY - 40 * scale * bulk - 10, shellW);
    }
    this.drawProjectiles(combat, tileW, { x: centerX, y: centerY });
  }

  drawShield(x, y, rx, ry) {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = `rgba(150,238,214,${0.55 + 0.25 * Math.sin(this.time * 5)})`;
    ctx.fillStyle = 'rgba(110,214,190,.10)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawFocus(x, y, radius) {
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(255,214,120,.95)';
    ctx.lineWidth = 2.4;
    const spin = this.time * 0.9;
    for (let arc = 0; arc < 4; arc += 1) {
      ctx.beginPath();
      ctx.ellipse(x, y, radius, radius * 0.85, 0, spin + arc * 1.571, spin + arc * 1.571 + 0.95);
      ctx.stroke();
    }
  }

  drawPlate(enemy, x, plateY, shellW) {
    const ctx = this.ctx;
    // La plaque garde le pictogramme : la forme et l'icône disent la même chose.
    const hp = clamp(enemy.hp / enemy.maxHp, 0, 1);
    const barW = (enemy.captain ? 62 : 38) * (shellW < 420 ? 0.55 : 1);
    const plateX = clamp(x - (barW + 20) / 2, 4, this.width - barW - 26);
    ctx.fillStyle = 'rgba(6,16,20,.84)';
    roundedRect(ctx, plateX - 2, plateY - 9, barW + 26, 18, 5);
    ctx.fill();
    ctx.fillStyle = enemy.type === 'air' ? '#b88b78' : '#9b8163';
    roundedRect(ctx, plateX, plateY - 7, 18, 14, 3);
    ctx.fill();
    ctx.save();
    ctx.translate(plateX + 2, plateY - 7);
    ctx.scale(0.58, 0.58);
    ctx.strokeStyle = '#100e0e';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke(new Path2D(enemyIconPath(enemy.id)));
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    roundedRect(ctx, plateX + 21, plateY - 3, barW, 6, 3);
    ctx.fill();
    ctx.fillStyle = enemy.captain ? '#f1c765' : hp > 0.55 ? '#a7c77a' : '#e2816f';
    roundedRect(ctx, plateX + 21, plateY - 3, Math.max(3, barW * hp), 6, 3);
    ctx.fill();
  }

  drawProjectiles(combat, tileW, center) {
    const ctx = this.ctx;
    for (const projectile of combat.projectiles) {
      const foe = this.enemyPositions.get(projectile.fromId || projectile.targetId);
      if (!foe) continue;
      // Un tir ennemi va du navire au flanc de la carapace.
      const from = projectile.fromId ? { x: foe.x, y: foe.y + tileW * 0.3 } : this.tilePosition(projectile.fromX, projectile.fromY);
      const to = projectile.fromId ? { x: lerp(foe.x, center.x, 0.3), y: lerp(foe.y, center.y, 0.3) } : foe;
      const t = clamp(projectile.age / projectile.duration, 0, 1);
      const x = lerp(from.x, to.x, t);
      const y = lerp(from.y - tileW * 0.3, to.y, t) - Math.sin(t * Math.PI) * 24;
      const at = (step) => ({ x: lerp(from.x, to.x, step), y: lerp(from.y - tileW * 0.3, to.y, step) - Math.sin(step * Math.PI) * 24 });
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = SHOT_COLORS[projectile.shot] || (projectile.heavy ? '#8fe9ff' : '#ffc46b');
      for (let part = 0; part < 6; part += 1) {
        const tail = at(Math.max(0, t - part * 0.035));
        const next = at(Math.max(0, t - (part + 1) * 0.035));
        ctx.globalAlpha = 0.85 - part * 0.13;
        ctx.lineWidth = (projectile.heavy ? 6 : 3.4) * (1 - part * 0.14);
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(next.x, next.y);
        ctx.stroke();
      }
      if (t < 0.25) {
        // Éclair de bouche.
        ctx.globalAlpha = 0.8 - t * 3;
        ctx.fillStyle = '#ffe9b0';
        ctx.beginPath();
        ctx.arc(from.x, from.y - tileW * 0.3, projectile.heavy ? 11 : 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fffbe8';
      ctx.beginPath();
      ctx.arc(x, y, projectile.heavy ? 4.5 : 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawShellLabels(state, centerX, centerY, shellW, shellH) {
    const ctx = this.ctx;
    ctx.save();
    ctx.textAlign = 'center';
    const width = Math.min(270, Math.max(180, this.width - 24));
    const boxX = clamp(centerX - width / 2, 12, this.width - width - 12);
    const y = Math.min(this.height - 22, Math.max(30, centerY + shellH * 0.61));
    ctx.fillStyle = 'rgba(4, 16, 20, .78)';
    roundedRect(ctx, boxX, y - 17, width, 34, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(203, 189, 143, .3)';
    ctx.lineWidth = 1;
    roundedRect(ctx, boxX + 0.5, y - 16.5, width - 1, 33, 2);
    ctx.stroke();
    ctx.fillStyle = '#e8e0c2';
    ctx.font = '600 14px "Palatino Linotype", Palatino, Georgia, serif';
    ctx.fillText(`${state.turtleName} · ${TIERS[state.tier].name}`, boxX + width / 2, y + 5);
    ctx.restore();
  }

  drawWorldMap(state, ui) {
    const ctx = this.ctx;
    this.nodePositions.clear();
    // Creatures and the player turtle keep the same relative size on every screen.
    const mapScale = clamp(Math.min(this.width / 960, this.height / 640), 0.55, 1.15);
    const cx = this.width * 0.5;
    const cy = this.height * 0.51;
    const rx = this.width * 0.43;
    const ry = this.height * 0.38;

    ctx.save();
    ctx.strokeStyle = 'rgba(190, 224, 215, .10)';
    ctx.lineWidth = 1;
    for (let ring = 1; ring <= 4; ring += 1) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * ring / 4, ry * ring / 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 6) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry);
      ctx.stroke();
    }
    ctx.restore();

    for (const node of state.worldNodes) {
      if (!node.discovered) continue;
      const drift = Math.sin(this.time * 0.26 + node.angle * 3) * 0.012;
      // Worlds sit on a ring outside the player turtle so no name collides with the city label.
      const radial = 0.36 + node.distance * 0.64;
      const x = cx + Math.cos(node.angle + drift) * radial * rx;
      const y = cy + Math.sin(node.angle + drift) * radial * ry + (node.altitude === 'air' ? Math.sin(this.time + node.angle) * 10 - 18 : 0);
      const radius = (node.kind === 'island' ? 24 : 29) * mapScale;
      this.nodePositions.set(node.id, { x, y, radius });
      const selected = ui.selectedWorldNodeId === node.id;
      const hovered = this.hoverNodeId === node.id;

      if (node.visited || selected) {
        ctx.strokeStyle = selected ? 'rgba(241, 210, 134, .72)' : 'rgba(179, 219, 198, .18)';
        ctx.lineWidth = selected ? 2 : 1;
        ctx.setLineDash(selected ? [8, 6] : [4, 8]);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      this.spots?.push({ kind: node.kind, x, y, radius: node.defeated ? radius * 0.75 : radius, tier: 1 + (node.name.length % 3), turn: node.angle, lit: selected || hovered });
      this.drawWorldCreature(node, x, y, radius, selected, hovered, mapScale);
    }

    this.spots?.push({ kind: 'turtle', home: true, x: cx, y: cy, radius: 58 * mapScale, tier: state.tier, turn: 0 });
    this.drawPlayerTurtleMap(state, cx, cy, mapScale);
  }

  drawPlayerTurtleMap(state, x, y, scale = 1) {
    const ctx = this.ctx;
    if (!this.stage) this.drawPlayerTurtleBody(state, x, y, scale);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f1e7c8';
    ctx.font = `700 ${Math.max(10, Math.round(13 * scale))}px system-ui`;
    ctx.fillText(state.cityName, x, y + 56 * scale);
    ctx.font = `500 ${Math.max(9, Math.round(11 * scale))}px system-ui`;
    ctx.fillStyle = 'rgba(241,231,200,.72)';
    ctx.fillText(state.turtleName, x, y + 71 * scale);
  }

  drawPlayerTurtleBody(state, x, y, scale) {
    const ctx = this.ctx;
    drawShallows(ctx, x, y, 62 * scale, this.time);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    drawTurtle(ctx, { shellW: 116, shellH: 86, tier: state.tier, time: this.time, detail: 0.4 });
    for (const [dx, dy, size] of [[-24, -5, 17], [-13, -13, 15], [22, -9, 15], [13, 11, 14]]) drawTree(ctx, dx, dy, size);
    ctx.drawImage(this.buildingSprite(state.tier >= 3 ? 'citadel' : 'home', CATEGORY_COLORS.habitat, 0.8), -31, -42, 62, 60);
    ctx.restore();
  }

  drawWorldCreature(node, x, y, radius, selected, hovered, mapScale = 1) {
    const ctx = this.ctx;
    const relationColor = node.relation >= 60 ? '#9fd8a8' : node.relation >= 25 ? '#7bb78d' : node.relation >= 0 ? '#c6b77e' : node.relation >= -44 ? '#cfae74' : '#c46f65';
    if (!this.stage) {
      if (node.altitude === 'air') drawShadow(ctx, x, y + radius + 15, radius * 1.1, radius * 0.30, 0.16);
      else drawShallows(ctx, x, y, radius, this.time);
    }
    if (selected || hovered) {
      ctx.strokeStyle = selected ? '#f1d589' : '#d9e7d8';
      ctx.lineWidth = selected ? 3 : 2;
      ctx.beginPath();
      ctx.arc(x, y, radius + 8 * mapScale + Math.sin(this.time * 3) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (!this.stage) this.drawCreatureBody(node, x, y, radius);

    if (node.kind === 'whale' && node.faction === 'Chorale des Profondeurs' && !node.defeated) {
      // Trois ondes de chant : la Chorale se reconnaît de loin dans l'archipel.
      ctx.save();
      ctx.strokeStyle = 'rgba(143, 209, 198, 0.78)';
      ctx.lineWidth = Math.max(1.2, 1.6 * mapScale);
      ctx.lineCap = 'round';
      for (let wave = 0; wave < 3; wave += 1) {
        const reach = radius * 0.42 + wave * 6 * mapScale + Math.sin(this.time * 0.8 + wave) * 1.5;
        ctx.beginPath();
        ctx.arc(x, y - radius * 0.25, reach, -Math.PI * 0.78, -Math.PI * 0.22);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.fillStyle = relationColor;
    ctx.beginPath();
    ctx.arc(x + radius * 0.72, y - radius * 0.62, Math.max(3.5, 5 * mapScale), 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ede5cb';
    ctx.font = `700 ${Math.max(10, Math.round(11 * mapScale))}px system-ui`;
    ctx.fillText(node.name, x, y + radius * (this.stage ? 1.3 : 1) + 18 * mapScale);
  }

  drawCreatureBody(node, x, y, radius) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = node.defeated ? 0.38 : 1;
    if (node.kind === 'turtle') {
      drawTurtle(ctx, { shellW: radius * 1.9, shellH: radius * 1.4, tier: 1 + (node.name.length % 3), time: this.time + node.angle, detail: 0.3 });
      for (const [dx, dy] of [[-0.35, -0.15], [0.1, -0.28], [0.32, 0.12]]) drawTree(ctx, dx * radius, dy * radius, radius * 0.42);
    } else if (node.kind === 'whale') {
      ctx.fillStyle = '#4d6d78';
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 1.12, radius * 0.55, 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-radius, 0);
      ctx.lineTo(-radius * 1.45, -radius * 0.5);
      ctx.lineTo(-radius * 1.28, radius * 0.2);
      ctx.closePath();
      ctx.fill();
      // Pale throat grooves, lit back and a watchful eye.
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 1.12, radius * 0.55, 0.05, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = 'rgba(214, 236, 232, .5)';
      ctx.beginPath();
      ctx.ellipse(radius * 0.36, radius * 0.5, radius * 0.9, radius * 0.3, -0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(190, 232, 236, .28)';
      ctx.beginPath();
      ctx.ellipse(-radius * 0.1, -radius * 0.46, radius, radius * 0.26, 0.03, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(38, 66, 78, .5)';
      ctx.lineWidth = 1;
      for (let groove = 0; groove < 4; groove += 1) {
        ctx.beginPath();
        ctx.moveTo(radius * 0.95, radius * (0.16 + groove * 0.09));
        ctx.quadraticCurveTo(radius * 0.4, radius * (0.3 + groove * 0.09), -radius * 0.2, radius * (0.28 + groove * 0.09));
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = '#0f2027';
      ctx.beginPath();
      ctx.arc(radius * 0.7, -radius * 0.02, Math.max(1.4, radius * 0.06), 0, Math.PI * 2);
      ctx.fill();
      for (const [dx, dy] of [[-0.25, -0.42], [0.08, -0.46]]) drawTree(ctx, dx * radius, dy * radius, radius * 0.4);
    } else if (node.kind === 'crab') {
      ctx.fillStyle = '#846254';
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 0.8, radius * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#846254';
      ctx.lineWidth = 5;
      for (let side of [-1, 1]) {
        for (let i = -1; i <= 1; i += 1) {
          ctx.beginPath();
          ctx.moveTo(side * radius * 0.55, i * radius * 0.25);
          ctx.lineTo(side * radius * 1.2, i * radius * 0.48);
          ctx.stroke();
        }
        ctx.fillStyle = '#9d7360';
        ctx.beginPath();
        ctx.ellipse(side * radius * 1.06, -radius * 0.62, radius * 0.3, radius * 0.2, side * -0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(244, 206, 168, .34)';
      ctx.beginPath();
      ctx.ellipse(-radius * 0.14, -radius * 0.2, radius * 0.56, radius * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(this.buildingSprite('citadel', '#c3a27c', 0.8), -radius * 0.62, -radius * 1.0, radius * 1.24, radius * 1.2);
    } else if (node.kind === 'manta') {
      ctx.fillStyle = '#6e7184';
      ctx.beginPath();
      ctx.moveTo(0, radius * 0.22);
      ctx.quadraticCurveTo(-radius * 0.7, radius * 0.8, -radius * 1.18, -radius * 0.22);
      ctx.quadraticCurveTo(-radius * 0.45, -radius * 0.6, 0, -radius * 0.18);
      ctx.quadraticCurveTo(radius * 0.45, -radius * 0.6, radius * 1.18, -radius * 0.22);
      ctx.quadraticCurveTo(radius * 0.7, radius * 0.8, 0, radius * 0.22);
      ctx.fill();
      ctx.strokeStyle = '#6e7184';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, radius * 0.15);
      ctx.lineTo(0, radius * 1.1);
      ctx.stroke();
    } else if (node.kind === 'leviathan') {
      ctx.strokeStyle = '#634e57';
      ctx.lineWidth = radius * 0.62;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-radius, radius * 0.35);
      ctx.bezierCurveTo(-radius * 0.3, -radius, radius * 0.4, radius, radius, -radius * 0.3);
      ctx.stroke();
      ctx.lineCap = 'butt';
    } else {
      ctx.fillStyle = '#6d7e61';
      ctx.beginPath();
      ctx.moveTo(-radius, radius * 0.45);
      ctx.lineTo(-radius * 0.35, -radius * 0.52);
      ctx.lineTo(0, -radius * 0.25);
      ctx.lineTo(radius * 0.35, -radius * 0.64);
      ctx.lineTo(radius, radius * 0.45);
      ctx.quadraticCurveTo(0, radius * 0.8, -radius, radius * 0.45);
      ctx.closePath();
      ctx.fill();
      for (const [px, py, half] of [[-0.35, -0.52, 0.4], [0.35, -0.64, 0.42]]) {
        ctx.fillStyle = '#4b5d4c';
        ctx.beginPath();
        ctx.moveTo(px * radius, py * radius);
        ctx.lineTo((px + half) * radius, radius * 0.4);
        ctx.lineTo(px * radius, radius * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e9ecdf';
        ctx.beginPath();
        ctx.moveTo(px * radius, py * radius);
        ctx.lineTo((px + 0.12) * radius, (py + 0.26) * radius);
        ctx.lineTo(px * radius, (py + 0.19) * radius);
        ctx.lineTo((px - 0.1) * radius, (py + 0.26) * radius);
        ctx.closePath();
        ctx.fill();
      }
      for (const [dx, dy] of [[-0.62, 0.22], [-0.08, 0.3], [0.6, 0.26]]) drawTree(ctx, dx * radius, dy * radius, radius * 0.36);
    }
    ctx.restore();
  }

  drawVignette() {
    const ctx = this.ctx;
    const gradient = ctx.createRadialGradient(this.width / 2, this.height / 2, this.width * 0.2, this.width / 2, this.height / 2, Math.max(this.width, this.height) * 0.72);
    gradient.addColorStop(0, 'rgba(0,0,0,0)');
    gradient.addColorStop(1, 'rgba(0,8,12,.30)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.width, this.height);
  }
}
