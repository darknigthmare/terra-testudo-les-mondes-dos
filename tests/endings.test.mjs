import assert from 'node:assert/strict';
import { ENDINGS, determineEnding, endingScores } from '../src/endings.js';
import { createGame } from '../src/state.js';

function place(state, buildingId) {
  const tile = state.tiles.find((entry) => !entry.building);
  tile.building = { id: buildingId, level: 1, hp: 100, cooldown: 0 };
}

assert.deepEqual(ENDINGS.map((ending) => ending.id), ['federation', 'conquest', 'sanctuary']);
for (const ending of ENDINGS) {
  for (const key of ['title', 'lead', 'epilogue', 'proverb']) {
    assert.ok(typeof ending[key] === 'string' && ending[key].length > 12, `texte de fin incomplet : ${ending.id}/${key}`);
  }
}
assert.equal(new Set(ENDINGS.map((ending) => ending.title)).size, ENDINGS.length, 'les fins doivent avoir des titres distincts');

const peaceful = createGame({ seed: 21 });
peaceful.worldNodes.forEach((node, index) => {
  node.defeated = false;
  node.relation = index < 3 ? 45 : 0;
});
peaceful.stats.trades = 9;
peaceful.harmony = 90;
const federation = determineEnding(peaceful);
assert.equal(federation.id, 'federation');
assert.ok(federation.scores.federation > federation.scores.conquest);

const warlike = createGame({ seed: 22 });
warlike.worldNodes.forEach((node) => { node.defeated = true; });
warlike.stats.raidsWon = 6;
warlike.stats.enemiesDefeated = 40;
assert.equal(determineEnding(warlike).id, 'conquest');

const sacred = createGame({ seed: 23 });
for (const id of ['temple', 'worldRoot', 'citadel', 'grandSanctuary', 'worldGate']) place(sacred, id);
sacred.harmony = 90;
assert.equal(determineEnding(sacred).id, 'sanctuary');

const untouched = createGame({ seed: 24 });
assert.equal(determineEnding(untouched).id, 'federation', 'sans relief, la fédération reste la voix par défaut');
assert.deepEqual(Object.keys(endingScores(untouched)), ['federation', 'conquest', 'sanctuary']);
assert.deepEqual(determineEnding(untouched), determineEnding({ ...untouched }), 'le calcul des fins reste déterministe');

console.log('✓ fins : fédération, conquête et sanctuaire choisies par l’état de la partie.');
