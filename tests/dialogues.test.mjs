import assert from 'node:assert/strict';
import {
  DIALOGUE_CHARACTERS,
  DIALOGUE_IDS,
  DIALOGUES,
  pendingDialogues,
  triggeredDialogues,
} from '../src/dialogues.js';
import { QUESTS } from '../src/data.js';
import { createGame, hydrateGame } from '../src/state.js';

const characters = Object.values(DIALOGUE_CHARACTERS);
assert.equal(characters.length, 5, 'la distribution doit contenir cinq voix nommées');
assert.deepEqual(characters.map((character) => character.name), [
  'Nerée de la Vigie',
  'Sable',
  'L’Archiviste Onze-Plumes',
  'Mère Tilo',
  'Consul Vhar',
]);
assert.equal(DIALOGUE_IDS.size, 10, 'cinq répliques d’âge et cinq répliques de quête');
assert.equal(new Set(DIALOGUES.map((dialogue) => dialogue.id)).size, DIALOGUES.length);

const ageDialogues = DIALOGUES.filter((dialogue) => dialogue.trigger.type === 'age');
assert.deepEqual(ageDialogues.map((dialogue) => dialogue.trigger.tier), [0, 1, 2, 3, 4]);
assert.equal(new Set(ageDialogues.map((dialogue) => dialogue.character)).size, 5, 'un personnage par âge');

const questDialogues = DIALOGUES.filter((dialogue) => dialogue.trigger.type === 'quest');
assert.equal(questDialogues.length, 5);
const questIds = new Set(QUESTS.map((quest) => quest.id));
assert.ok(questDialogues.every((dialogue) => questIds.has(dialogue.trigger.questId)));
assert.equal(new Set(questDialogues.map((dialogue) => dialogue.character)).size, 5, 'un personnage par moment de quête');

for (const dialogue of DIALOGUES) {
  assert.ok(DIALOGUE_CHARACTERS[dialogue.character], `${dialogue.id} doit avoir une voix connue`);
  assert.ok(dialogue.text.length > 20 && dialogue.text.length <= 190, `${dialogue.id} doit rester une bulle courte`);
  const sentenceEnds = dialogue.text.match(/[.!?](?:\s|$)/g) || [];
  assert.ok(sentenceEnds.length <= 3, `${dialogue.id} doit tenir en trois phrases maximum`);
}

const fresh = createGame({ seed: 20261128, cityName: 'Test', turtleName: 'Atlas' });
assert.deepEqual(fresh.seenDialogues, []);
assert.deepEqual(triggeredDialogues(fresh).map((dialogue) => dialogue.id), ['age-0']);
assert.deepEqual(pendingDialogues(fresh).map((dialogue) => dialogue.id), ['age-0']);

fresh.seenDialogues.push('age-0');
assert.deepEqual(pendingDialogues(fresh), [], 'une réplique vue ne doit pas revenir');

fresh.completedQuests.push('firstWatchtower');
assert.deepEqual(pendingDialogues(fresh).map((dialogue) => dialogue.id), ['quest-firstWatchtower']);
fresh.seenDialogues.push('quest-firstWatchtower');
assert.deepEqual(pendingDialogues(fresh), []);

fresh.tier = 1;
assert.deepEqual(pendingDialogues(fresh).map((dialogue) => dialogue.id), ['age-1']);
fresh.tier = 4;
assert.deepEqual(pendingDialogues(fresh).map((dialogue) => dialogue.id), ['age-4']);

const hydrated = hydrateGame({
  ...JSON.parse(JSON.stringify(fresh)),
  seenDialogues: ['age-4', 'quest-firstVictory', 'inconnue'],
}, false);
assert.deepEqual(hydrated.seenDialogues, ['age-4', 'quest-firstVictory'], 'seules les répliques connues sont restaurées');

console.log('✓ dialogues : cinq voix, dix bulles d’âge et de quête, textes courts et dédoublonnage.');
