// Monde 3D sans carte graphique : modèles, relief, lumière et visée.
import assert from 'node:assert/strict';
import { BUILDINGS, ENEMY_TYPES, TERRAIN } from '../src/data.js';
import { BUILDING_IDS, buildingModel, propModel, raiderModel, suburbModel } from '../src/world3d/buildings.js';
import { creatureModel } from '../src/world3d/creatures.js';
import { Effects, KIND } from '../src/world3d/fx.js';
import { BASIN, FALLS, FRONT, PASSES, SEA, mountainHeight, waterfallMesh } from '../src/world3d/turtle.js';
import { World3D, daylight, transform } from '../src/world3d/world.js';

function extent(mesh) {
  let side = 0;
  let low = Infinity;
  for (let i = 0; i < mesh.count; i += 1) {
    const [x, y, z] = mesh.f.subarray(i * 6, i * 6 + 3);
    assert.ok(Number.isFinite(x + y + z), 'sommet invalide');
    side = Math.max(side, Math.abs(x), Math.abs(z));
    low = Math.min(low, y);
  }
  return { side, low };
}

// Chaque bâtiment, terrain, faubourg, assaillant et créature a son modèle.
assert.deepEqual([...BUILDING_IDS].sort(), Object.keys(BUILDINGS).sort());
for (const id of BUILDING_IDS) {
  const near = buildingModel(id);
  const far = buildingModel(id, true);
  const { side, low } = extent(near);
  assert.ok(side < 0.6, `${id} déborde de sa case (${side})`);
  assert.ok(low > -0.05, `${id} s'enfonce sous le sol (${low})`);
  assert.ok(far.count > 0 && far.count < near.count * 0.75, `${id} : version lointaine trop lourde`);
}
for (const terrain of Object.keys(TERRAIN)) for (let k = 0; k < 5; k += 1) extent(propModel(terrain, k));
for (let style = 0; style < 3; style += 1) for (let k = 0; k < 9; k += 1) assert.ok(extent(suburbModel(style, k)).side < 0.6);
for (const id of Object.keys(ENEMY_TYPES)) assert.ok(raiderModel(id).count > 100, id);
for (const kind of ['whale', 'crab', 'manta', 'leviathan', 'island']) assert.ok(creatureModel(kind).count > 300, kind);

// Les montagnes bordent la cité, s'abaissent devant elle et laissent passer les cascades.
const crest = (angle) => Math.max(...Array.from({ length: 40 }, (_, i) => mountainHeight(angle, 1 + i * 0.007)));
const back = Array.from({ length: 30 }, (_, i) => crest(FRONT + Math.PI + (i - 15) * 0.05)).filter((h) => h > 0.02);
const front = Array.from({ length: 30 }, (_, i) => crest(FRONT + (i - 15) * 0.02));
assert.ok(Math.max(...back) > Math.max(...front) * 2);
assert.equal(mountainHeight(1, 0.99), 0, 'aucun relief sur les cases');
for (const pass of PASSES) assert.ok(crest(pass) < 0.08, 'col encombré');

// La grande chute a sa falaise au-dessus du lac ; les rivières finissent dans la mer.
assert.ok(mountainHeight(BASIN, 1.14) > 0.14 && mountainHeight(BASIN, 1.04) < 0.01);
extent(waterfallMesh());
assert.equal(FALLS.length, PASSES.length + 1);
for (const { p } of FALLS.slice(0, PASSES.length)) assert.ok(Math.abs(p[1] - SEA) < 0.05, 'la chute n’atteint pas la mer');

// Raid : tir, impact, naufrage en deux morceaux, puis plus rien ne reste en mémoire.
{
  const fx = new Effects();
  const enemies = [{ uid: 'a', id: 'skiff', hp: 10 }, { uid: 'b', id: 'glider', hp: 10 }];
  const combat = { id: 'raid', enemies, shellTime: 0, projectiles: [{ id: 'p', fromX: 0, fromY: 0, targetId: 'a', age: 0, duration: 0.2, heavy: true }] };
  const place = (enemy) => ({ x: 9, y: enemy.uid === 'b' ? 2 : -2, z: 0, size: 1, air: enemy.uid === 'b', turn: 0, roll: 0, dx: 1, dz: 0 });
  const step = (delta, events = [], fight = combat) => fx.update({ delta, R: 5, sea: -2, combat: fight, events, place, muzzle: () => ({ x: 0, y: 1, z: 0 }) });
  step(0);
  assert.equal(fx.parts.length, 0, 'mouvement réduit : aucune particule');
  step(0.05);
  assert.equal(fx.shots.size, 1);
  combat.projectiles = [];
  for (const enemy of enemies) enemy.hp = 0;
  step(0.05, enemies.map((enemy) => ({ enemy, killed: true, breached: false })));
  assert.equal(fx.shots.size, 0);
  assert.equal(fx.wrecks.length, 2);
  for (let i = 0; i < 6; i += 1) step(0.05);
  assert.ok(fx.parts.some((p) => p.kind === KIND.fire), 'pas d’explosion');
  assert.deepEqual(fx.wrecks.map((wreck) => fx.pieces(wreck).length), [2, 1]);
  const count = fx.pack([0, 5, 9], 5);
  assert.ok(count > 0 && fx.data.subarray(0, count * 16).every(Number.isFinite));
  // Riposte : le tir part du navire et vise un point fixe de la carapace, ou le dôme.
  for (const guarded of [false, true]) {
    const foe = { uid: 'c', id: 'rammer', hp: 10 };
    const siege = { id: `s${guarded}`, enemies: [foe], shellTime: guarded ? 3 : 0, projectiles: [{ id: 'e', fromId: 'c', shot: 'ball', age: 0, duration: 0.8 }] };
    let aimed = 0;
    const fire = () => fx.update({ delta: 0.05, R: 5, sea: -2, combat: siege, events: [], place, muzzle: () => null, struck: (at, dome) => { aimed += 1; return { x: at.x * 0.6, y: 0, z: 0, size: 0.4, guarded: dome }; } });
    fire(); fire();
    assert.equal(aimed, 1, 'le point visé ne bouge pas');
    assert.equal(fx.shots.get('e').to.guarded, guarded);
    siege.projectiles = [];
    fx.parts = [];
    fx.wrecks = [];
    fire();
    assert.equal(fx.shots.size, 0);
    assert.equal(fx.parts.some((p) => p.kind === KIND.fire), !guarded, 'le dôme arrête le boulet sans feu');
  }
  // La bataille se termine : les épaves finissent de couler toutes seules.
  for (let i = 0; i < 180; i += 1) step(0.05, [], null);
  assert.equal(fx.wrecks.length + fx.parts.length, 0);
}

// La lumière éclaire toujours d'en haut, le jour plus fort que la nuit.
const power = (time) => daylight(time, 0.2).sun.reduce((a, b) => a + b);
for (let t = 0; t < 1; t += 0.02) {
  const { dir } = daylight(t, 0.3);
  assert.ok(Math.abs(Math.hypot(...dir) - 1) < 1e-9 && dir[1] > 0.15);
}
assert.ok(power(0.5) > power(0) * 3);

// Un point du sol projeté à l'écran puis visé redonne le même point, à tous les zooms.
for (const [width, height] of [[1280, 760], [390, 740]]) for (const zoom of [0.55, 1, 3, 8]) {
  const world = Object.assign(Object.create(World3D.prototype), { width, height, camera: { x: 2, z: -1, zoom, pull: 0 } });
  world.frame(17);
  for (const [x, z] of [[2, -1], [3.4, 0.2], [0.5, -2.5]]) {
    const at = world.project(x, 0, z);
    const ground = world.pick(at.x, at.y);
    assert.ok(Math.hypot(ground.x - x, ground.z - z) < 0.02, `visée décalée au zoom ${zoom}`);
  }
}
const moved = transform(1, 2, 3, 2);
assert.deepEqual([moved[0], moved[12], moved[13], moved[14]], [2, 1, 2, 3]);
console.log('Monde 3D: modèles, relief, lumière et visée validés.');

// Décor des six eaux : il défile, reste hors du chemin des assaillants et se fond pendant la traversée.
{
  const { ahead, paintRegions } = await import('../src/world3d/regions.js');
  const { Stage } = await import('../src/world3d/stage.js');
  const { REGIONS, TRAVEL_SECONDS } = await import('../src/voyage.js');
  const far = ahead(3, -2);
  assert.ok(Math.abs(Math.hypot(far.x, far.z) - Math.hypot(3, 2)) < 1e-9);
  for (const { id } of REGIONS) {
    let drawn = 0;
    let at = null;
    const models = new Map();
    const world = {
      radius: 10, sea: -4, visible: () => true, set: (values) => { if (values.uModel) at = values.uModel; },
      mesh: (key, make) => { if (!models.has(key)) models.set(key, make()); return models.get(key); },
      draw: (mesh) => {
        drawn += 1;
        assert.ok(mesh.count > 20 && mesh.count < 60000, id);
        extent(mesh);
        assert.ok(Number.isFinite(at[0] + at[12] + at[13] + at[14]), id);
      },
    };
    for (let i = 0; i < 12; i += 1) paintRegions(world, { mix: [{ id, amount: 1 }], drift: i * 1.7, time: i * 5, night: 0 });
    assert.ok(drawn > 40, `${id} : décor absent`);
    drawn = 0;
    paintRegions(world, { mix: [{ id, amount: 0 }], drift: 0, time: 0, night: 0 });
    assert.equal(drawn, 0, `${id} : décor visible hors de ses eaux`);
  }
  const waters = (voyage) => Stage.prototype.waters({ voyage });
  assert.deepEqual(waters({ region: 'ecume', heading: null }).tint, [1, 1, 1]);
  const half = waters({ region: 'ecume', heading: 'fosses', remaining: TRAVEL_SECONDS / 2 });
  assert.ok(half.tint[0] < 1 && half.tint[0] > 0.3 && half.mix.length === 2);

  // La salve chargée du capitaine se voit partir, une seule fois.
  const fx = new Effects();
  const boss = { uid: 'z', id: 'rammer', hp: 9, captain: true, salvo: 1 };
  const combat = { id: 'salve', enemies: [boss], projectiles: [], shellTime: 0 };
  const tick = () => fx.update({ delta: 0.05, R: 5, sea: -2, combat, events: [], place: () => ({ x: 9, y: -2, z: 0, size: 1, dx: -1, dz: 0 }), muzzle: () => null, struck: () => ({ x: 6, y: 0, z: 0, size: 0.4 }) });
  for (let i = 0; i < 10; i += 1) tick();
  assert.ok(fx.primed.has('z') && !fx.parts.some((p) => p.kind === KIND.fire));
  boss.salvo = 'done';
  tick();
  assert.ok(fx.parts.some((p) => p.kind === KIND.fire) && !fx.primed.has('z'));
}
console.log('Grand Tour en 3D : six décors et salve du capitaine validés.');
