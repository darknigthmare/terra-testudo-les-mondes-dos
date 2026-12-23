// Mise en scène de la partie dans le monde 3D : cité, chantier, flotte, passants, raids et carte.
import { BUILDINGS } from '../data.js';
import { lightning, skyLight, weatherLook } from '../scenery.js';
import { walkerCount } from '../life.js';
import { ARRIVAL, activeBounds, clamp, countBuildings, isTileActive, lerp, validateBuild } from '../state.js';
import { REGION_BY_ID, crossing } from '../voyage.js';
import { creatureModel } from './creatures.js';
import { Effects } from './fx.js';
import { paintRegions } from './regions.js';
import { shellPoint } from './turtle.js';
import { HEADING, IDENTITY, MIDDLE, MODELS, NEAR, RIGHT, World3D, transform } from './world.js';

const MARK_VALID = 1;
const MARK_BONUS = 2;
const smooth = (t) => t * t * (3 - 2 * t);

// Direction d'un point dans le repère de la tortue : 0 vers la tête.
export function bearing({ x, z }) {
  const [c, s] = [Math.cos(HEADING), Math.sin(HEADING)];
  return Math.atan2(s * x + c * z, c * x - s * z);
}

export class Stage {
  constructor(canvas) {
    this.world = new World3D(canvas);
    this.pinch = null;
    this.effects = new Effects();
    this.pose = { alert: 0, look: 0, tuck: 0, slam: 0, flinch: 0, droop: 0, greet: 0, beat: 0 };
    this.greeted = 9;
    this.drift = 0;
    this.walked = 0;
  }

  resize(width, height, ratio) {
    this.world.resize(width, height, ratio);
  }

  // Cale la caméra sur la cité et renvoie les mesures attendues par le reste du jeu.
  layout(state, zoom, delta) {
    const { world } = this;
    const { size, start, end } = activeBounds(state);
    const raid = state.combat || state.pendingRaid ? 1 : 0;
    world.camera.pull = delta ? lerp(world.camera.pull, raid, 1 - Math.exp(-delta * 1.8)) : raid;
    world.camera.zoom = zoom;
    world.frame(size / 2 + 0.6);
    const at = world.project(0, 0, 0);
    const tileW = world.unit0 * Math.SQRT2;
    return { start, end, size, zoom, tileW, tileH: tileW / 2, originX: at.x, originY: at.y, bob: 0, cityR: world.radius * world.unit0 };
  }

  tile(x, y) {
    return this.world.project(x - MIDDLE, 0, y - MIDDLE);
  }

  tileAt(state, px, py) {
    const at = this.world.pick(px, py);
    if (!at) return null;
    const x = Math.round(at.x + MIDDLE);
    const y = Math.round(at.z + MIDDLE);
    return isTileActive(state, x, y) ? { x, y } : null;
  }

  panBy(dx, dy) {
    const { world } = this;
    const cx = world.width / 2;
    const cy = world.height * 0.6;
    world.hold(world.pick(cx, cy), cx + dx, cy + dy);
  }

  zoomTo(zoom, anchor) {
    const { world } = this;
    const ground = anchor && world.pick(anchor.x, anchor.y);
    world.camera.zoom = zoom;
    world.frame(world.radius);
    if (ground) world.hold(ground, anchor.x, anchor.y);
  }

  pinchTo(zoom, gesture) {
    const key = `${gesture.startMidX},${gesture.startMidY},${gesture.startZoom}`;
    if (this.pinch?.key !== key) this.pinch = { key, ground: this.world.pick(gesture.startMidX, gesture.startMidY) };
    this.world.camera.zoom = zoom;
    this.world.frame(this.world.radius);
    if (this.pinch.ground) this.world.hold(this.pinch.ground, gesture.midX, gesture.midY);
  }

  recenter() {
    this.world.camera.x = 0;
    this.world.camera.z = 0;
  }

  // Terrain possible pour le bâtiment choisi ; le doré signale un rendement supérieur.
  marks(state, city, id) {
    if (!id) return null;
    const data = BUILDINGS[id];
    return {
      key: id,
      of: (tile) => (tile.building || !data.allowed.includes(tile.terrain) ? 0 : id === 'farm' && tile.terrain === 'fertile' ? MARK_BONUS : MARK_VALID),
    };
  }

  // Place d'un assaillant : angle et distance de la partie, reportés autour de la carapace.
  raider(enemy, time) {
    const R = this.world.radius;
    const approach = clamp((enemy.distance - 0.14) / 1.06, 0, 1);
    const reach = R * lerp(1.6, 2.2, approach);
    const lane = (enemy.laneOffset || 0) * R * 0.24;
    const [c, s] = [Math.cos(enemy.angle), Math.sin(enemy.angle)];
    const right = c * reach - s * lane;
    const near = s * reach + c * lane;
    const size = R * (enemy.captain ? 0.27 : 0.19);
    const air = enemy.type === 'air';
    // La vague du ressac soulève les navires à son passage.
    const [crest, power] = this.effects.surge;
    const lift = air ? 0 : R * 0.09 * power * Math.exp(-(((reach / R) - crest) ** 2) * 90);
    const turn = Math.atan2(RIGHT[1] * c + NEAR[1] * s, -(RIGHT[0] * c + NEAR[0] * s));
    return {
      x: RIGHT[0] * right + NEAR[0] * near, z: RIGHT[1] * right + NEAR[1] * near,
      y: air ? R * (0.34 + Math.sin(time * 2 + enemy.angle * 2) * 0.03) : this.world.sea + size * (0.03 + Math.sin(time * 1.7 + enemy.angle) * 0.05) + lift,
      size, air,
      // La proue (+x) vise la cité.
      turn, dx: Math.cos(turn), dz: -Math.sin(turn),
      roll: Math.sin(time * 1.6 + enemy.angle * 5) * 0.09,
    };
  }

  // Où tombe le tir d'un assaillant : le flanc tourné vers lui, ou le dôme du repli.
  struck(at, guarded) {
    const R = this.world.radius;
    const size = R * 0.09;
    const away = Math.hypot(at.x, at.z);
    if (guarded) {
      const reach = Math.min(R * 1.7, away * 0.9);
      return { x: at.x / away * reach, y: this.world.sea + R * (0.2 + Math.random() * 0.15), z: at.z / away * reach, size, guarded };
    }
    const angle = bearing(at) + (Math.random() - 0.5) * 0.3;
    const [px, py, pz] = shellPoint(angle, 1.33 + Math.random() * 0.2);
    const [c, s] = [Math.cos(HEADING), Math.sin(HEADING)];
    return { x: (c * px + s * pz) * R, y: py * R, z: (c * pz - s * px) * R, size };
  }

  // Clic sur la tête : un geste vers la tortue.
  headAt(px, py) {
    const R = this.world.radius;
    const p = this.world.project(Math.cos(HEADING) * 1.95 * R, this.world.sea + 0.16 * R, -Math.sin(HEADING) * 1.95 * R);
    return Math.hypot(p.x - px, p.y - py) < Math.max(26, p.scale * R * 0.3);
  }

  // Les eaux visibles : une seule à l'ancre, deux fondues l'une dans l'autre pendant la traversée.
  waters(state) {
    const { voyage } = state;
    const t = smooth(clamp((crossing(state) - 0.2) / 0.7, 0, 1));
    const mix = [{ id: voyage.region, amount: 1 - t }];
    if (voyage.heading) mix.push({ id: voyage.heading, amount: t });
    const sum = (of) => mix.reduce((total, { id, amount }) => total + of(REGION_BY_ID[id]) * amount, 0);
    return {
      mix, tint: [0, 1, 2].map((k) => sum((region) => region.tint[k])),
      air: Object.fromEntries(['mist', 'cover', 'chop', 'wind'].map((key) => [key, sum((region) => region.sky[key] || 0)])),
    };
  }

  // La tortue suit des yeux la cible désignée, sinon l'assaillant le plus proche.
  stance(state, { delta, time, events, wave }) {
    const { pose } = this;
    const { combat, voyage } = state;
    const seen = combat && !combat.outcome ? combat.enemies.filter((enemy) => enemy.hp > 0 && enemy.distance <= ARRIVAL) : [];
    const foe = seen.find((enemy) => enemy.uid === combat.focusId) || seen.sort((a, b) => a.distance - b.distance)[0];
    const ease = (from, to, pace) => (delta ? lerp(from, to, 1 - Math.exp(-delta * pace)) : to);
    pose.alert = ease(pose.alert, foe ? 1 : 0, 2.5);
    pose.look = ease(pose.look, foe ? clamp(-bearing(this.raider(foe, time)), -0.75, 0.75) : 0, 2.2);
    pose.tuck = ease(pose.tuck, combat?.shellTime > 0 ? 1 : 0, 4);
    // Faim ou blessures lui font baisser la tête ; l'âge las la ralentit.
    const weak = state.satiety < 30 || state.vitality < (100 + state.tier * 45) * 0.35;
    pose.droop = ease(pose.droop, weak ? 1 : state.tier === 3 ? 0.35 : 0, 0.8);
    this.greeted += delta;
    pose.greet = this.greeted < 2.6 ? Math.sin(this.greeted / 2.6 * Math.PI) * (0.8 + Math.sin(this.greeted * 7) * 0.2) : 0;
    pose.beat += delta * (0.75 + (voyage.heading ? 0.75 : 0) + pose.alert * 0.35 - pose.droop * 0.25);
    this.drift += delta * (voyage.heading ? 0.3 : 0.07);
    this.walked += delta * (state.pendingRaid ? 3.4 : 1);
    const t = wave?.age ?? 9;
    pose.slam = t < 0.22 ? Math.sin(t / 0.22 * Math.PI / 2) : t < 1.1 ? Math.cos((t - 0.22) * 9) * Math.exp(-(t - 0.22) * 4) : 0;
    pose.flinch = delta && events.some((event) => event.breached) ? 1 : Math.max(0, pose.flinch - delta * 1.6);
  }

  paintShell(world, { state, ui, city, time, moving, hover, mix }) {
    const R = world.radius;
    world.draw(world.ground());
    world.drawCity({ all: false }, !ui.selectedBuildId);
    // Chantiers : le bâtiment sort de terre avec un léger rebond.
    for (const cell of city.cells) {
      if (!cell.kind) continue;
      const chunkWaits = cell.waiting;
      if (!cell.fresh && !chunkWaits) continue;
      const t = moving ? clamp((time - cell.at) / 0.9, 0, 1) : 1;
      world.set({ uGrow: Math.max(0.04, 1 - Math.exp(-6 * t) * Math.cos(t * 9)) });
      const id = cell.kind.split(':')[0];
      world.draw(MODELS.building(world, id), [{ x: cell.tile.x - MIDDLE, y: 0, z: cell.tile.y - MIDDLE, turn: id === 'worldGate' ? Math.PI / 4 : 0 }]);
    }
    world.set({ uGrow: 1 });
    world.drawTurtle({ R, tier: state.tier, time, pose: this.pose });

    const { day, night } = skyLight(state.dayProgress);
    paintRegions(world, { mix, drift: this.drift, time, night });
    world.set({ uModel: IDENTITY });
    if (city.links.length && world.scale > 9 && !state.combat) {
      const people = [];
      // À l'alerte, chacun court chez soi : les rues se vident avant l'impact.
      const count = Math.ceil(walkerCount(state.population, night, city.links.length) * (state.pendingRaid ? clamp(state.pendingRaid.countdown / 9, 0, 1) : 1));
      for (let i = 0; i < count; i += 1) {
        const [a, b] = city.links[(i * 97) % city.links.length];
        const phase = (this.walked * (0.05 + (i % 5) * 0.009) + i * 0.377) % 2;
        const t = phase < 1 ? phase : 2 - phase;
        const lane = ((i % 3) - 1) * 0.045;
        people.push({ x: lerp(a.x, b.x, t) + lane - MIDDLE, z: lerp(a.y, b.y, t) - lane - MIDDLE, y: 0.005 + Math.abs(Math.sin(this.walked * 6 + i)) * 0.014, turn: 0 });
      }
      world.draw(MODELS.person(world), people, 1.25);
    }

    // En combat, les veilleurs tiennent les défenses.
    if (state.combat && world.scale > 9) {
      const guards = city.cells.filter(({ tile }) => BUILDINGS[tile.building?.id]?.defense).slice(0, 40).flatMap(({ tile }, i) => [-1, 1].map((side) => ({
        x: tile.x - MIDDLE + side * 0.3, z: tile.y - MIDDLE + 0.43, y: 0.005 + Math.max(0, Math.sin(time * 5 + i * 2 + side)) * 0.02, turn: 0,
      })));
      world.draw(MODELS.person(world), guards, 1.35);
    }

    // La flotte rentre au port dès l'alerte.
    if (!state.combat && !state.pendingRaid) {
      const ships = Math.min(5, countBuildings(state, 'harbor') + (state.expeditions?.length || 0));
      for (let i = 0; i < ships; i += 1) {
        const a = time * (0.03 + i * 0.004) + i * 1.9 + 0.8;
        const reach = R * (1.82 + (i % 2) * 0.22);
        world.set({ uModel: transform(Math.cos(a) * reach, world.sea + R * 0.012 + Math.sin(time * 1.5 + i) * R * 0.004, Math.sin(a) * reach, Math.max(0.75, R * 0.095), -a - Math.PI / 2, Math.sin(time * 1.3 + i) * 0.04, Math.sin(time * 1.1 + i) * 0.07) });
        world.draw(MODELS.boat(world));
      }
      for (let i = 0; i < Math.min(4, countBuildings(state, 'skyDock')); i += 1) {
        const a = -time * (0.05 + i * 0.007) + i * 2.4;
        world.set({ uModel: transform(Math.cos(a) * R * 0.95, R * 0.3 + 1.2 + Math.sin(time + i) * 0.08, Math.sin(a) * R * 0.95, Math.max(0.6, R * 0.07), -a + Math.PI / 2, Math.sin(time * 0.7 + i) * 0.03) });
        world.draw(MODELS.airship(world));
      }
    }
    if (day > 0.3 && weatherLook(state.weather).rain === 0) {
      const birds = Array.from({ length: 9 }, (_, i) => {
        const a = time * 0.16 + i * 0.16 + (i % 3) * 0.07;
        const reach = R * (0.9 + (i % 4) * 0.05);
        return { x: Math.cos(a) * reach, y: R * 0.42 + 0.7 + Math.sin(time * 3 + i) * 0.06, z: Math.sin(a) * reach, turn: -a - Math.PI / 2 };
      });
      world.set({ uModel: IDENTITY });
      world.draw(MODELS.bird(world), birds, Math.max(0.3, R * 0.034));
    }
    this.paintRaid(world, state, time);
    world.set({ uModel: IDENTITY });
    if (hover?.ghost) {
      world.set({ uGhost: [0.12, 0.75, 0.3] });
      world.draw(MODELS.building(world, ui.selectedBuildId), [{ x: hover.x - MIDDLE, y: 0.01, z: hover.y - MIDDLE }]);
      world.set({ uGhost: [0, 0, 0] });
    }
  }

  paintRaid(world, state, time) {
    for (const enemy of state.combat?.enemies || []) {
      if (enemy.hp <= 0 || enemy.distance > ARRIVAL) continue;
      const at = this.raider(enemy, time);
      world.set({ uModel: transform(at.x, at.y, at.z, at.size, at.turn, 0, at.roll), uHit: enemy.hitFlash > 0 ? 0.6 : 0 });
      world.draw(MODELS.raider(world, enemy.id));
      if (enemy.captain) world.draw(MODELS.crown(world), [{ x: enemy.id === 'abyssSpawn' ? 0.68 : 0, y: 1.25, z: 0 }], 1.4);
    }
    // Épaves : la coque se brise et sombre, les volants tombent en vrille.
    for (const wreck of this.effects.wrecks) {
      const size = wreck.at.size;
      for (const part of this.effects.pieces(wreck)) {
        world.set({ uModel: transform(part.x, part.y, part.z, size, part.turn, part.pitch, part.roll), uCut: part.cut, uHit: Math.max(0, 0.5 - Math.abs(wreck.age) * 2) });
        world.draw(MODELS.raider(world, wreck.id));
      }
    }
    world.set({ uCut: 0 });
    world.set({ uHit: 0 });
  }

  render(state, ui, { city, time, delta, moving, hoverTile, events, wave }) {
    const { world, effects } = this;
    let rising = 0;
    const built = [];
    for (const cell of city.cells) {
      if (cell.kind && cell.at !== cell.dusted) { if (moving && time - cell.at < 0.5) built.push({ x: cell.tile.x - MIDDLE, z: cell.tile.y - MIDDLE }); cell.dusted = cell.at; }
      cell.fresh = Boolean(cell.kind) && moving && time - cell.at < 0.9;
      if (cell.fresh) rising = rising * 31 + cell.tile.x * CELLS_ID + cell.tile.y;
    }
    world.survey(city, rising);
    world.stream(time, !delta || !this.started);
    this.started = true;
    // Tant que son quartier n'est pas refait, un bâtiment neuf reste dessiné à part.
    const pending = new Set();
    for (const chunk of world.chunks.values()) {
      const skipped = world.fine && chunk.nearKey !== undefined ? chunk.nearSkipped : chunk.farSkipped;
      if (skipped) for (const tile of skipped) pending.add(tile);
    }
    for (const cell of city.cells) cell.waiting = pending.has(cell.tile);
    const id = ui.selectedBuildId;
    world.paintTiles(city, this.marks(state, city, id));
    const target = hoverTile && isTileActive(state, hoverTile.x, hoverTile.y) ? hoverTile : null;
    const ok = target && id && validateBuild(state, id, target.x, target.y).ok;
    const look = weatherLook(state.weather);
    const { mix, tint, air } = this.waters(state);
    this.stance(state, { delta: moving ? delta : 0, time, events, wave });
    effects.update({
      delta: moving ? delta : 0, R: world.radius, sea: world.sea, combat: state.combat, events, wave, raining: look.rain, falls: world.falls(),
      place: (enemy) => this.raider(enemy, time),
      struck: (at, guarded) => this.struck(at, guarded),
      muzzle: (x, y) => ({ x: x - MIDDLE, y: 0.95, z: y - MIDDLE }),
      burning: city.cells.filter(({ tile }) => tile.building?.hp < 55).slice(0, 6).map(({ tile }) => ({ x: tile.x - MIDDLE, z: tile.y - MIDDLE })), built: built.slice(0, 12),
    });
    world.render({
      effects, tint, air, scars: [state.scars.count, state.scars.mended], time, tier: state.tier, dayProgress: state.dayProgress, look, flash: lightning(time, look, moving) * 2.4, homes: !id, build: id ? 1 : 0,
      hover: target ? [target.x - MIDDLE, target.y - MIDDLE, 1, id ? (ok ? 2 : 1) : 0] : null,
      select: ui.selectedTile ? [ui.selectedTile.x - MIDDLE, ui.selectedTile.y - MIDDLE, 1, 0] : null,
      paint: (w) => this.paintShell(w, { state, ui, city, time, moving, mix, hover: ok ? { ...target, ghost: true } : null }),
    }, delta);
  }

  // Carte du monde : même océan, vu de haut ; `spots` donne la place à l'écran de chaque monde.
  renderMap(state, spots, { time, delta, moving }) {
    const { world } = this;
    const kept = [world.radius, world.camera.pull];
    world.camera.pull = 0;
    world.radius = 10;
    world.aim(62, 0.92, 0.37, 0, 0);
    world.sea = -4;
    const look = weatherLook(state.weather);
    world.render({
      time, map: true, tier: state.tier, dayProgress: state.dayProgress, look, flash: lightning(time, look, moving) * 2.4, clear: 4.6, disc: kept[0],
      paint: (w) => {
        for (const spot of spots) {
          const air = spot.kind === 'manta';
          const level = air ? 1 : w.sea;
          const at = w.pick(spot.x, spot.y, level);
          if (!at) continue;
          const size = spot.radius * 1.25 / w.project(at.x, level, at.z).scale;
          w.set({ uHit: spot.lit ? 0.06 : 0 });
          if (spot.kind === 'turtle') {
            const R = size * 0.78;
            w.set({ uR: R });
            w.drawTurtle({ x: at.x, y: w.sea + R * 0.4, z: at.z, R, tier: spot.tier, time: time + spot.turn, coarse: true, wild: !spot.home, yaw: HEADING + (spot.home ? 0 : Math.sin(spot.turn * 7) * 0.7) });
            if (spot.home) {
              w.set({ uModel: transform(at.x, w.sea + R * 0.4, at.z, R / kept[0]) });
              w.draw(w.ground());
              w.drawCity({ all: true }, true);
            }
            w.set({ uR: 10 });
          } else {
            const bob = Math.sin(time * 0.9 + spot.turn) * 0.06;
            w.set({ uModel: transform(at.x, level + (spot.kind === 'island' ? 0 : bob) * size, at.z, size, HEADING + Math.sin(spot.turn * 5) * 0.6, bob * 0.6, bob) });
            w.draw(w.mesh(`life${spot.kind}`, () => creatureModel(spot.kind)));
          }
        }
        w.set({ uModel: IDENTITY, uHit: 0 });
      },
    }, delta);
    [world.radius, world.camera.pull] = kept;
  }
}

const CELLS_ID = 45;
