import assert from 'node:assert/strict';
import { buildChronicle } from '../src/chronicle.js';
import { QUESTS, TIERS } from '../src/data.js';
import { createGame } from '../src/state.js';

function makeCompletedGame() {
  const state = createGame({
    seed: 4242,
    cityName: 'Havre-d’Écaille',
    turtleName: 'Oroméa',
    difficulty: 'voyage',
  });
  state.tier = TIERS.length - 1;
  state.day = 42;
  state.totalSeconds = 12 * 3600 + 35 * 60;
  state.population = 137;
  state.prosperity = 1600;
  state.harmony = 88;
  state.satiety = 81;
  state.completedQuests = QUESTS.map((quest) => quest.id);
  state.stats.expeditionsCompleted = 8;
  state.stats.raidsWon = 5;
  state.stats.raidsLost = 1;
  state.stats.enemiesDefeated = 30;
  state.stats.trades = 12;
  state.stats.buildingsPlaced = 24;
  state.stats.buildingsLost = 3;
  state.achievements = ['elder', 'wonders', 'faithful'];
  state.silence = 'release';
  state.worldNodes[0].visited = true;
  state.worldNodes[0].relation = 40;
  state.worldNodes[1].visited = true;
  state.worldNodes[1].defeated = true;
  for (const id of ['citadel', 'grandSanctuary', 'worldGate']) {
    const tile = state.tiles.find((entry) => !entry.building);
    tile.building = { id, level: 1, hp: 100, cooldown: 0 };
  }
  return state;
}

const goals = [
  { id: 'elder', title: 'Porteuse d’un royaume', target: 4, value: (state) => state.tier },
  { id: 'expeditions', title: 'Maître des courants', target: 8, value: (state) => state.stats.expeditionsCompleted },
  { id: 'raids', title: 'Carapace imprenable', target: 5, value: (state) => state.stats.raidsWon },
  { id: 'allies', title: 'Fédération des géants', target: 3, value: () => 0 },
];

const state = makeCompletedGame();
const { filename, content } = buildChronicle(state, goals);

assert.equal(filename, 'chronique-havre-d-ecaille-jour-42.md');
assert.match(content, /^# Chronique de Havre-d’Écaille/m);
assert.match(content, /Oroméa a atteint la forme Tortue-monde elder/);
assert.match(content, /137 habitants vivent/);
assert.match(content, /8 expéditions ont quitté la carapace/);
assert.match(content, /5 raids/);
assert.match(content, /30 ennemis ont été vaincus/);
assert.match(content, /24 bâtiments ont été posés/);
assert.match(content, /Citadelle des mondes-dos/);
assert.match(content, /Tous les gestes fondateurs/);
assert.match(content, /Porteuse d’un royaume/);
assert.match(content, /mode libre laisse encore/);
assert.match(content, /## Les succès/);
assert.match(content, /3 des 22 succès du voyage sont gravés/);
assert.match(content, /Porteuse d’un royaume/);
assert.match(content, /après 12 h 35 de jeu/);
assert.match(content, /Le monde le plus fidèle reste/);
assert.match(content, /Le Long Silence a été laissé partir vers le Grand Tour\./);
assert.match(content, /## La fin choisie/);
assert.match(content, /Le Siècle de la carapace|La Fédération des géants|Le Rêve sur son dos/);
assert.match(content, /Tu n’as pas bâti une ville sur un monstre/);
assert.doesNotMatch(content, /"tiles"|"resources"|"savedAt"|undefined|NaN/);

const minimal = buildChronicle(createGame({ seed: 7 }), []);
assert.match(minimal.content, /^# Chronique de Havre-d’Écaille/m);
assert.match(minimal.content, /Aucune expédition n’a encore quitté la carapace/);
assert.match(minimal.content, /Aucun héritage n’est encore gravé/);
assert.match(minimal.content, /Aucun des 22 succès n’est encore gravé/);
assert.match(minimal.content, /Le Long Silence n’a pas encore montré son ombre\./);
assert.match(minimal.content, /## La fin choisie/);

console.log('✓ chronique : récit Markdown personnalisé, exportable et distinct du JSON.');
