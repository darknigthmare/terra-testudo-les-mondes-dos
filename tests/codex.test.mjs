import assert from 'node:assert/strict';
import { buildCodex, CODEX_CATEGORIES } from '../src/codex.js';
import { createGame } from '../src/state.js';

const fresh = createGame({ seed: 20261128, cityName: 'Test', turtleName: 'Atlas' });
const freshCodex = buildCodex(fresh);
const category = (codex, id) => codex.categories.find((item) => item.id === id);
const entry = (codex, id) => codex.categories.flatMap((item) => item.entries).find((item) => item.id === id);

assert.deepEqual(CODEX_CATEGORIES.map((item) => item.id), ['peuples', 'factions', 'batiments', 'ennemis', 'bestiaire', 'lieux', 'regions', 'voix', 'histoire']);
assert.equal(freshCodex.categories.length, 9);
assert.equal(category(freshCodex, 'peuples').total, 6);
assert.equal(category(freshCodex, 'factions').total, 12);
assert.equal(category(freshCodex, 'batiments').total, 24);
assert.equal(category(freshCodex, 'ennemis').total, 6);
assert.equal(category(freshCodex, 'bestiaire').total, 6);
assert.equal(category(freshCodex, 'lieux').total, 9);
assert.equal(category(freshCodex, 'regions').total, 6);
assert.equal(category(freshCodex, 'voix').total, 7);
assert.equal(category(freshCodex, 'histoire').total, 6);
assert.equal(category(freshCodex, 'voix').unlocked, 0);
assert.equal(freshCodex.total, 82);
assert.equal(category(freshCodex, 'peuples').unlocked, 0, 'les peuples demandent une exploration');
assert.equal(category(freshCodex, 'factions').unlocked, 0);
assert.equal(category(freshCodex, 'lieux').unlocked, 0);
assert.equal(category(freshCodex, 'batiments').unlocked, 5, 'cinq bâtiments sont connus au Tortillon');
assert.equal(category(freshCodex, 'ennemis').unlocked, 2, 'deux menaces sont connues au Tortillon');
assert.equal(category(freshCodex, 'bestiaire').unlocked, 2, 'deux créatures paisibles sont connues au Tortillon');
assert.equal(freshCodex.unlocked, 11, 'la Mer d’Écume et la première ère sont connues de tous');

const building = entry(freshCodex, 'building-farm');
assert.equal(building.title, 'Terrasse nourricière');
assert.equal(building.unlocked, true);
assert.equal(building.iconType, 'building');
const lockedBuilding = entry(freshCodex, 'building-harbor');
assert.equal(lockedBuilding.unlocked, false);
assert.match(lockedBuilding.unlockHint, /rang/);

fresh.tier = 4;
const elderCodex = buildCodex(fresh);
assert.equal(category(elderCodex, 'batiments').unlocked, 24);
assert.equal(category(elderCodex, 'ennemis').unlocked, 6);
assert.equal(category(elderCodex, 'bestiaire').unlocked, 6);
assert.equal(category(elderCodex, 'peuples').unlocked, 0, 'vieillir ne remplace pas l’exploration');

const visited = fresh.worldNodes[0];
visited.visited = true;
const exploredCodex = buildCodex(fresh);
assert.equal(entry(exploredCodex, `people-${visited.kind}`).unlocked, true);
assert.equal(entry(exploredCodex, `place-${visited.id}`).unlocked, true);
assert.equal(entry(exploredCodex, `place-${visited.id}`).title, visited.name);
assert.equal(category(exploredCodex, 'peuples').unlocked, 1);
assert.equal(category(exploredCodex, 'factions').unlocked, 1);
assert.equal(entry(exploredCodex, `people-${visited.kind}`).unlocked, true);
const factionEntry = exploredCodex.categories
  .find((item) => item.id === 'factions').entries
  .find((item) => item.title === visited.faction);
assert.equal(factionEntry.unlocked, true);
assert.match(entry(exploredCodex, `people-${visited.kind}`).unlockHint, /Archipel/);

const allIds = exploredCodex.categories.flatMap((item) => item.entries.map((item) => item.id));
assert.equal(new Set(allIds).size, allIds.length, 'les entrées du codex doivent avoir des identifiants uniques');

console.log('✓ codex : 9 catégories, 82 entrées, déblocages par âge et exploration.');
