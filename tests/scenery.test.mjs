import assert from 'node:assert/strict';
import { lightning, skyLight, tileNoise, weatherLook, WEATHER_LOOK } from '../src/scenery.js';

// Les six météos que la simulation peut produire ont toutes un rendu ; une inconnue reste claire.
for (const name of ['Clair', 'Pluie nourricière', 'Brume nacrée', 'Vents hauts', 'Mer d’huile', 'Orage lointain']) {
  assert.ok(Object.hasOwn(WEATHER_LOOK, name), name);
}
assert.equal(weatherLook('inconnue'), WEATHER_LOOK.Clair);

assert.equal(skyLight(0).night, 1, 'minuit est nuit');
assert.equal(skyLight(0.5).night, 0, 'midi est jour');
assert.ok(skyLight(0.24).golden > 0.5 && skyLight(0.74).golden > 0.5, 'aube et crépuscule sont dorés');
assert.ok(Math.abs(skyLight(0).day - skyLight(0.999999).day) < 1e-4, 'le changement de jour ne saute pas');

// Sécurité photosensible : ni éclair en mouvement réduit, ni flash vif ou répété.
const storm = weatherLook('Orage lointain');
let flashes = 0;
for (let t = 0, before = 0; t < 60; t += 1 / 60) {
  const value = lightning(t, storm, true);
  assert.ok(value <= 0.22);
  assert.equal(lightning(t, storm, false), 0);
  if (value > before) flashes += 1;
  before = value;
}
assert.ok(flashes <= 6, `${flashes} éclairs par minute`);
assert.equal(lightning(0.1, WEATHER_LOOK.Clair, true), 0);

for (let i = 0; i < 8; i += 0.7) assert.ok(Math.abs(tileNoise(0, i, 8) - tileNoise(8, i, 8)) < 1e-9, 'texture sans couture');

console.log('✓ décor : six météos rendues, cycle jour/nuit continu, éclairs doux et désactivables, textures sans couture.');
