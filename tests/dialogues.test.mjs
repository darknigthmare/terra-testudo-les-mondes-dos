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
assert.equal(characters.length, 7, 'la distribution doit contenir cinq voix nommées, la Chorale et le rêve');
assert.deepEqual(characters.map((character) => character.name), [
  'Nerée de la Vigie',
  'Sable',
  'L’Archiviste Onze-Plumes',
  'Mère Tilo',
  'Consul Vhar',
  'La Chorale des Profondeurs',
  'La tortue',
]);
assert.equal(DIALOGUE_CHARACTERS.chorale.icon, 'whale', 'la Chorale porte un sceau de baleine');
assert.equal(DIALOGUE_CHARACTERS.chorale.voice, 'choir', 'la Chorale parle avec une voix chantée');
assert.equal(DIALOGUE_CHARACTERS.chorale.seal, undefined, 'la Chorale n’a pas de sceau lettré');
assert.equal(DIALOGUE_IDS.size, 35, 'âges, quêtes, Chorale, régions, parcours et rêves');
assert.equal(new Set(DIALOGUES.map((dialogue) => dialogue.id)).size, DIALOGUES.length);

const ageDialogues = DIALOGUES.filter((dialogue) => dialogue.trigger.type === 'age');
assert.deepEqual(ageDialogues.map((dialogue) => dialogue.trigger.tier), [0, 1, 2, 3, 4]);
assert.equal(new Set(ageDialogues.map((dialogue) => dialogue.character)).size, 5, 'un personnage par âge');

const questDialogues = DIALOGUES.filter((dialogue) => dialogue.trigger.type === 'quest');
assert.equal(questDialogues.length, 5);
const questIds = new Set(QUESTS.map((quest) => quest.id));
assert.ok(questDialogues.every((dialogue) => questIds.has(dialogue.trigger.questId)));
assert.equal(new Set(questDialogues.map((dialogue) => dialogue.character)).size, 5, 'un personnage par moment de quête');

const choirDialogues = DIALOGUES.filter((dialogue) => dialogue.character === 'chorale');
assert.equal(choirDialogues.length, 6, 'la Chorale parle au premier monde baleine, au chant et aux trois issues');
assert.deepEqual(choirDialogues.map((dialogue) => dialogue.trigger.type), ['whale', 'event', 'event', 'silence', 'silence', 'silence']);
assert.deepEqual(choirDialogues.slice(1, 3).map((dialogue) => dialogue.trigger), [
  { type: 'event', eventId: 'whaleSong', choice: 0 },
  { type: 'event', eventId: 'whaleSong', choice: 1 },
]);
assert.deepEqual(choirDialogues.slice(3).map((dialogue) => dialogue.trigger.outcome), ['end', 'lull', 'release']);

for (const dialogue of DIALOGUES) {
  assert.ok(DIALOGUE_CHARACTERS[dialogue.character], `${dialogue.id} doit avoir une voix connue`);
  assert.ok(dialogue.text.length > 20 && dialogue.text.length <= 190, `${dialogue.id} doit rester une bulle courte`);
  const sentenceEnds = dialogue.text.match(/[.!?](?:\s|$)/g) || [];
  assert.ok(sentenceEnds.length <= 3, `${dialogue.id} doit tenir en trois phrases maximum`);
  if (dialogue.character === 'chorale') {
    assert.match(dialogue.text, /^\(.+?\) \S/, `${dialogue.id} doit s’ouvrir par une didascalie chantée`);
  }
}

const fresh = createGame({ seed: 20261128, cityName: 'Test', turtleName: 'Atlas' });
assert.deepEqual(fresh.seenDialogues, []);
assert.deepEqual(fresh.resolvedEvents, []);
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

// La Chorale : première baleine-monde approchée, explorée ou vaincue.
const whale = fresh.worldNodes[0];
Object.assign(whale, { kind: 'whale', visited: false, explored: false, defeated: false });
fresh.worldNodes[1].kind = 'island';
fresh.worldNodes[1].visited = true;
assert.ok(!triggeredDialogues(fresh).some((dialogue) => dialogue.character === 'chorale'), 'pas de Chorale sans baleine approchée');
whale.visited = true;
assert.ok(pendingDialogues(fresh).some((dialogue) => dialogue.id === 'choir-firstWhale'), 'la Chorale salue la première baleine');
fresh.seenDialogues.push('choir-firstWhale');
whale.visited = false;
whale.explored = true;
assert.ok(triggeredDialogues(fresh).some((dialogue) => dialogue.id === 'choir-firstWhale'), 'une baleine explorée compte aussi');
whale.explored = false;
whale.defeated = true;
assert.ok(triggeredDialogues(fresh).some((dialogue) => dialogue.id === 'choir-firstWhale'), 'une baleine vaincue compte aussi');
whale.defeated = false;

// Chant sous la coque : une didascalie par réponse.
fresh.resolvedEvents.push({ id: 'whaleSong', choice: 0 });
assert.deepEqual(
  pendingDialogues(fresh).filter((dialogue) => dialogue.character === 'chorale').map((dialogue) => dialogue.id),
  ['choir-whaleSong-reply'],
);
fresh.seenDialogues.push('choir-whaleSong-reply');
fresh.resolvedEvents.push({ id: 'whaleSong', choice: 1 });
assert.deepEqual(
  pendingDialogues(fresh).filter((dialogue) => dialogue.character === 'chorale').map((dialogue) => dialogue.id),
  ['choir-whaleSong-listen'],
);
fresh.seenDialogues.push('choir-whaleSong-listen');
fresh.resolvedEvents.push({ id: 'gentleRain', choice: 0 });
assert.equal(
  pendingDialogues(fresh).filter((dialogue) => dialogue.character === 'chorale').length,
  0,
  'un autre événement ne déclenche pas la Chorale',
);

// Issues du Long Silence : une didascalie par issue, jamais deux.
for (const outcome of ['end', 'lull', 'release']) {
  fresh.silence = outcome;
  const pending = pendingDialogues(fresh).filter((dialogue) => dialogue.character === 'chorale').map((dialogue) => dialogue.id);
  assert.deepEqual(pending, [`choir-silence-${outcome}`], `l’issue ${outcome} doit faire parler la Chorale`);
  fresh.seenDialogues.push(`choir-silence-${outcome}`);
}
fresh.silence = null;

// Régions, parcours des voix et rêves.
const lived = createGame({ seed: 8 });
const said = () => triggeredDialogues(lived).map((dialogue) => dialogue.id);
lived.voyage.known.push('varech');
lived.scars = { count: 2, mended: 1 };
lived.doctrine = 'sea';
lived.stats.raidsWon = 5;
for (const id of ['voyage-varech', 'tilo-scar', 'tilo-mended', 'sable-doctrine', 'neree-roads']) assert.ok(said().includes(id), id);
assert.ok(!said().includes('tour-1'));
lived.voyage.tours = 1;
assert.ok(said().includes('tour-1'));
const [crab] = lived.worldNodes;
Object.assign(crab, { kind: 'crab', visited: true, relation: 30 });
assert.ok(said().includes('vhar-partner') && !said().includes('vhar-rival'));
crab.relation = -50;
assert.ok(said().includes('vhar-rival') && !said().includes('vhar-partner'));
Object.assign(lived, { tier: 3, day: 9, dayProgress: 0.5 });
assert.ok(!said().includes('dream-2'), 'elle ne rêve pas en plein jour');
lived.dayProgress = 0.95;
assert.ok(said().includes('dream-2'));

// La sauvegarde garde les événements résolus et rejette les entrées inconnues.
const hydrated = hydrateGame({
  ...JSON.parse(JSON.stringify(fresh)),
  seenDialogues: ['age-4', 'quest-firstVictory', 'inconnue'],
  resolvedEvents: [
    { id: 'whaleSong', choice: 1 },
    { id: 42, choice: 0 },
    { id: 'gentleRain', choice: 'inconnu' },
    'texte',
  ],
}, false);
assert.deepEqual(hydrated.seenDialogues, ['age-4', 'quest-firstVictory'], 'seules les répliques connues sont restaurées');
assert.deepEqual(hydrated.resolvedEvents, [
  { id: 'whaleSong', choice: 1 },
  { id: 'gentleRain', choice: null },
], 'seuls les événements résolus bien formés sont restaurés');

console.log('✓ dialogues : cinq voix nommées, la Chorale en six didascalies, textes courts et dédoublonnage.');
