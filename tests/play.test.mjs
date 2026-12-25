import assert from 'node:assert/strict';
import { ENEMY_TYPES } from '../src/data.js';
import { WEATHER_SOUND } from '../src/audio.js';
import { BattleFx } from '../src/battle.js';
import { readPad } from '../src/gamepad.js';
import { cityLinks, suburbs, walkerCount } from '../src/life.js';
import { composeBar, hertz } from '../src/music.js';
import { WEATHER_LOOK } from '../src/scenery.js';

// Musique : chaque mesure est stable, bornée et audible.
assert.equal(hertz(69), 440);
for (const raid of [false, true]) for (const night of [false, true]) for (let tier = 0; tier < 5; tier += 1) {
  let total = 0;
  for (let bar = 0; bar < 32; bar += 1) {
    const phrase = composeBar(bar, { tier, night, raid });
    assert.deepEqual(phrase, composeBar(bar, { tier, night, raid }));
    for (const note of phrase.notes) {
      assert.ok(note.at >= 0 && note.at < phrase.seconds && note.length > 0);
      assert.ok(note.midi >= 24 && note.midi <= 100, `note ${note.midi} hors registre`);
    }
    total += phrase.notes.length;
  }
  assert.ok(total > 32);
}
assert.ok(composeBar(0, { raid: true }).notes.some((note) => note.voice === 'drum'));
assert.deepEqual(Object.keys(WEATHER_SOUND).sort(), Object.keys(WEATHER_LOOK).sort(), 'chaque temps a son bruit et son image');

// Manette : un appui long se répète pour les directions, jamais pour les actions.
const pad = (...down) => ({ axes: [0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: down.includes(i), value: 0 })) });
const held = new Map();
assert.deepEqual(readPad(pad(0, 15), held, 0), ['confirm', 'right']);
assert.deepEqual(readPad(pad(0, 15), held, 100), []);
assert.deepEqual(readPad(pad(0, 15), held, 400), ['right']);
assert.deepEqual(readPad(pad(), held, 420), []);
assert.deepEqual(readPad(pad(0), held, 440), ['confirm']);
assert.deepEqual(readPad({ ...pad(), axes: [0.1, -0.9] }, new Map(), 0), ['up']);

// Cité : les chemins relient des voisins bâtis, et la nuit vide les rues.
const tile = (x, y, built = true) => ({ x, y, building: built ? { id: 'home' } : null });
assert.equal(cityLinks([tile(0, 0), tile(1, 0), tile(0, 1, false), tile(3, 3)]).length, 1);
assert.equal(walkerCount(50, 0, 0), 0);
assert.ok(walkerCount(50, 1, 20) < walkerCount(50, 0, 20));
assert.ok(walkerCount(9999, 0, 999) <= 150);

// Faubourgs : absents du hameau, bornés par la population, jamais sur un bâtiment ni un champ.
const plain = [];
for (let y = 0; y < 21; y += 1) for (let x = 0; x < 21; x += 1) {
  plain.push({ x, y, terrain: x === 11 ? 'fertile' : 'grass', building: x === 10 && y === 10 ? { id: 'home' } : null });
}
assert.equal(suburbs(plain, 12, 4).size, 0);
assert.equal(suburbs(plain, 40, 4).size, 28);
assert.equal(suburbs(plain.map((at) => ({ ...at, building: null })), 40, 4).size, 0);
for (const at of suburbs(plain, 9999, 4).keys()) assert.ok(!at.building && at.terrain === 'grass');

// Effets : un coup crée des dégâts, le mouvement réduit n'en crée aucun, la fin du raid nettoie.
const positions = new Map([['a', { x: 10, y: 10, facing: 1, scale: 1 }]]);
const raid = { id: 'r', powers: { surge: 0 }, enemies: [{ uid: 'a', id: Object.keys(ENEMY_TYPES)[0], type: 'sea', hp: 40 }] };
const fx = new BattleFx();
const step = (delta) => fx.update(raid, positions, delta, { x: 0, y: 0 });
step(0.016);
assert.equal(fx.sparks.length, 0);
raid.enemies[0].hp = 20;
step(0.016);
assert.equal(fx.numbers[0].value, 20);
raid.enemies[0].hp = -3;
// Comme en jeu : le rendu ne place plus un assaillant détruit.
const placed = [...positions];
positions.clear();
step(0.016);
assert.deepEqual([fx.events.length, fx.events[0].killed], [1, true]);
step(0.016);
assert.equal(fx.events.length, 0, 'un ennemi achevé sous zéro n’explose qu’une fois');
for (const [uid, at] of placed) positions.set(uid, at);
assert.equal(fx.wrecks.length, 1);
fx.update(null, positions, 0.016, { x: 0, y: 0 });
assert.equal(fx.sparks.length + fx.numbers.length + fx.wrecks.length, 0);
raid.enemies[0].hp = 40;
step(0);
raid.enemies[0].hp = 10;
step(0);
assert.equal(fx.sparks.length + fx.numbers.length, 0);

console.log('✓ jeu : musique stable, manette, vie de la cité et effets de raid.');
