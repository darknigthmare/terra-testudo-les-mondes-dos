import assert from 'node:assert/strict';
import { REGIONS } from '../src/voyage.js';
import {
  BUILDINGS,
  CAMPAIGN_ACTS,
  EXPEDITIONS,
  GAME_VERSION,
  PROGRESS_META,
  QUESTS,
  RANDOM_EVENTS,
  RESOURCE_META,
  SIDE_QUESTS,
  TIERS,
} from '../src/data.js';

const resourceKeys = new Set(Object.keys(RESOURCE_META));
const effectKeys = new Set([...resourceKeys, ...Object.keys(PROGRESS_META)]);
const questTypes = new Set(['building', 'population', 'tier', 'expedition', 'victory', 'worlds', 'trades', 'allies', 'defeated']);
const expeditionModes = new Set(['sea', 'air', 'mixed']);

function assertUniqueIds(items, label) {
  const ids = items.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length, `${label} must have unique IDs`);
}

assert.equal(GAME_VERSION, '3.0.0');
assert.equal(QUESTS.length, 15, 'the campaign must expose 15 progressive quests');
assert.equal(SIDE_QUESTS.length, 12, 'the archipelago must expose 12 optional objectives');
assert.equal(CAMPAIGN_ACTS.length, 5, 'the campaign journal must expose five acts');
assert.equal(EXPEDITIONS.length, 10, 'the expedition board must expose 10 routes');
assert.equal(RANDOM_EVENTS.length, 21, 'the event pool must expose 21 events');

assertUniqueIds(QUESTS, 'quests');
assertUniqueIds(SIDE_QUESTS, 'side quests');
assertUniqueIds(CAMPAIGN_ACTS, 'campaign acts');
assertUniqueIds(EXPEDITIONS, 'expeditions');
assertUniqueIds(RANDOM_EVENTS, 'events');

for (const quest of QUESTS) {
  assert.ok(questTypes.has(quest.type), `unsupported quest type: ${quest.type}`);
  assert.ok(Number.isInteger(quest.amount) && quest.amount > 0, `invalid quest amount: ${quest.id}`);
  if (quest.type === 'building') assert.ok(BUILDINGS[quest.target], `unknown quest building: ${quest.target}`);
  if (quest.type === 'tier') assert.ok(quest.amount < TIERS.length, `unreachable quest tier: ${quest.id}`);
  for (const key of Object.keys(quest.reward)) assert.ok(effectKeys.has(key), `unknown quest reward: ${key}`);
}

const actQuestIds = CAMPAIGN_ACTS.flatMap((act) => act.questIds);
assert.equal(actQuestIds.length, QUESTS.length, 'each campaign quest must belong to exactly one act');
assert.equal(new Set(actQuestIds).size, QUESTS.length, 'no campaign quest may appear in two acts');
for (const questId of actQuestIds) {
  assert.ok(QUESTS.some((quest) => quest.id === questId), `unknown quest in the campaign journal: ${questId}`);
}
for (const act of CAMPAIGN_ACTS) {
  assert.match(act.numeral, /^[IVX]+$/, `invalid act numeral: ${act.id}`);
  for (const key of ['name', 'tier', 'voice', 'ambience']) {
    assert.ok(typeof act[key] === 'string' && act[key].length > 3, `incomplete act: ${act.id}/${key}`);
  }
}
assert.deepEqual(CAMPAIGN_ACTS[0].questIds, QUESTS.slice(0, 6).map((quest) => quest.id), 'Act I follows the quest order');
assert.deepEqual(CAMPAIGN_ACTS.at(-1).questIds, [QUESTS.at(-1).id], 'Act V closes the campaign');

for (const quest of SIDE_QUESTS) {
  assert.ok(questTypes.has(quest.type), `unsupported side quest type: ${quest.type}`);
  assert.ok(typeof quest.faction === 'string' && quest.faction.length > 0, `side quest without faction: ${quest.id}`);
  assert.ok(Number.isInteger(quest.minTier) && quest.minTier >= 0 && quest.minTier < TIERS.length, `invalid side quest tier: ${quest.id}`);
  assert.ok(Number.isInteger(quest.amount) && quest.amount > 0, `invalid side quest amount: ${quest.id}`);
  if (quest.type === 'building') assert.ok(BUILDINGS[quest.target], `unknown side quest building: ${quest.target}`);
  for (const key of Object.keys(quest.reward)) assert.ok(effectKeys.has(key), `unknown side quest reward: ${key}`);
}
assert.equal(new Set(SIDE_QUESTS.map((quest) => quest.faction)).size, SIDE_QUESTS.length, 'each faction must own a single side quest');

const finalQuest = QUESTS.at(-1);
assert.equal(finalQuest.id, 'worldback');
assert.equal(finalQuest.type, 'tier');
assert.equal(finalQuest.amount, TIERS.length - 1);

for (const expedition of EXPEDITIONS) {
  assert.ok(expeditionModes.has(expedition.mode), `unsupported expedition mode: ${expedition.mode}`);
  assert.ok(expedition.duration > 0, `invalid expedition duration: ${expedition.id}`);
  assert.ok(expedition.danger >= 0 && expedition.danger <= 1, `invalid expedition danger: ${expedition.id}`);
  for (const [buildingId, amount] of Object.entries(expedition.requirements)) {
    assert.ok(BUILDINGS[buildingId], `unknown expedition requirement: ${buildingId}`);
    assert.ok(Number.isInteger(amount) && amount > 0, `invalid requirement amount: ${expedition.id}`);
  }
  for (const [key, range] of Object.entries(expedition.reward)) {
    assert.ok(effectKeys.has(key), `unknown expedition reward: ${key}`);
    assert.equal(range.length, 2, `invalid reward range: ${expedition.id}/${key}`);
    assert.ok(range[0] >= 0 && range[1] >= range[0], `reversed reward range: ${expedition.id}/${key}`);
  }
}

for (const event of RANDOM_EVENTS) {
  assert.ok(event.choices.length > 0, `event without choices: ${event.id}`);
  assert.ok(event.choices.some((choice) => !Object.keys(choice.cost || {}).length), `événement sans issue gratuite, la partie se bloquerait : ${event.id}`);
  for (const choice of event.choices) {
    for (const key of Object.keys(choice.cost || {})) assert.ok(resourceKeys.has(key), `unspendable event cost: ${key}`);
    for (const key of Object.keys(choice.effect || {})) assert.ok(effectKeys.has(key), `unknown event effect: ${key}`);
  }
}

// Contrat de longueurs §13.2 de la bible.
const wordCount = (text) => String(text).trim().split(/\s+/).length;
for (const building of Object.values(BUILDINGS)) {
  assert.ok(wordCount(building.name) <= 5, `nom de bâtiment trop long : ${building.name}`);
  assert.ok(building.description.length <= 90, `description de bâtiment trop longue (${building.description.length}) : ${building.name}`);
}
for (const quest of [...QUESTS, ...SIDE_QUESTS]) {
  assert.ok(wordCount(quest.title) <= 5, `titre de quête trop long : ${quest.title}`);
}
for (const expedition of EXPEDITIONS) {
  assert.ok(wordCount(expedition.name) <= 5, `nom d’expédition trop long : ${expedition.name}`);
}
for (const event of RANDOM_EVENTS) {
  assert.ok(wordCount(event.title) <= 5, `titre d’événement trop long : ${event.title}`);
  assert.ok(event.text.length <= 160, `texte d’événement trop long (${event.text.length}) : ${event.id}`);
  for (const choice of event.choices) {
    const count = wordCount(choice.label);
    assert.ok(count >= 2 && count <= 5, `choix d’événement hors 2–5 mots (${count}) : ${choice.label}`);
  }
}

const elderRoutes = EXPEDITIONS.filter((expedition) => ['sanctuaryPilgrimage', 'riftConvoy'].includes(expedition.id));
assert.equal(elderRoutes.length, 2, 'deux routes elder occupent le mode libre');
for (const route of elderRoutes) {
  assert.ok(Object.keys(route.requirements).length >= 2, `la route elder ${route.id} demande des infrastructures`);
}
assert.equal(new Set(RANDOM_EVENTS.map((event) => event.id)).size, 21, 'les vingt et un événements sont uniques');

assert.deepEqual(RANDOM_EVENTS.filter((event) => event.region).map((event) => event.region), REGIONS.map((region) => region.id), 'chaque eau du Grand Tour a sa rencontre');
console.log('✓ contenu 3.0.0 cohérent : 15 quêtes, 12 objectifs d’archipel, 10 expéditions, 21 événements, longueurs §13.2 tenues.');
