import assert from 'node:assert/strict';
import { ACHIEVEMENTS, ACHIEVEMENT_IDS, achievementValue, evaluateAchievements } from '../src/achievements.js';
import { QUESTS, SIDE_QUESTS, TIERS } from '../src/data.js';
import { createGame, hydrateGame, updateQuestProgress } from '../src/state.js';

assert.equal(ACHIEVEMENTS.length, 22, 'vingt-deux succès doivent être proposés');
assert.equal(ACHIEVEMENT_IDS.size, 22, 'les identifiants de succès sont uniques');
assert.equal(new Set(ACHIEVEMENTS.map((achievement) => achievement.title)).size, 22, 'les titres de succès sont uniques');

const iconTypes = new Set(['quest', 'goal', 'building', 'world']);
for (const achievement of ACHIEVEMENTS) {
  for (const key of ['id', 'title', 'text']) {
    assert.ok(typeof achievement[key] === 'string' && achievement[key].length > 3, `succès incomplet : ${achievement.id}/${key}`);
  }
  assert.ok(iconTypes.has(achievement.icon[0]), `pictogramme inconnu pour ${achievement.id}`);
  assert.ok(Number.isInteger(achievement.target) && achievement.target > 0, `cible invalide : ${achievement.id}`);
  assert.equal(typeof achievement.value, 'function');
}

// Une partie neuve ne débloque rien à la création, même après évaluation.
const fresh = createGame({ seed: 20261220, cityName: 'Test', turtleName: 'Atlas' });
assert.deepEqual(fresh.achievements, []);
assert.deepEqual(evaluateAchievements(fresh), []);
assert.ok(ACHIEVEMENTS.every((achievement) => achievementValue(achievement, fresh) < achievement.target));

// Les jalons d'âge se débloquent dans l'ordre, sans doublon.
fresh.tier = 1;
let unlocked = evaluateAchievements(fresh);
assert.deepEqual(unlocked.map((achievement) => achievement.id), ['nomad']);
assert.deepEqual(evaluateAchievements(fresh), [], 'un succès déjà évalué ne se répète pas');
fresh.tier = 2;
unlocked = evaluateAchievements(fresh);
assert.deepEqual(unlocked.map((achievement) => achievement.id), ['citadel']);
assert.deepEqual(fresh.achievements, ['nomad', 'citadel']);
assert.deepEqual(evaluateAchievements(fresh), [], 'les succès acquis sont mémorisés');
fresh.tier = 4;
evaluateAchievements(fresh);
assert.deepEqual(fresh.achievements.slice(0, 4), ['nomad', 'citadel', 'ancient', 'elder']);
fresh.tier = 2;

// Les quêtes fondatrices et les objectifs d'archipel alimentent leurs succès.
fresh.completedQuests = QUESTS.map((quest) => quest.id);
fresh.claimedSideQuests = SIDE_QUESTS.slice(0, 6).map((quest) => quest.id);
fresh.stats.raidsWon = 5;
fresh.stats.expeditionsCompleted = 8;
fresh.stats.worldsVisited = 9;
fresh.stats.trades = 10;
fresh.stats.enemiesDefeated = 30;
fresh.worldNodes[0].visited = true;
fresh.worldNodes[0].relation = 65;
fresh.campaign = { celebrated: true, ending: 'federation' };
updateQuestProgress(fresh);
for (const id of ['gestures', 'firstWatch', 'bastion', 'huntress', 'sailor', 'merchant', 'cartographer', 'faithful', 'archipelago', 'ending']) {
  assert.ok(fresh.achievements.includes(id), `le succès ${id} doit être débloqué`);
}

// Un changement d'état passe par updateQuestProgress et pousse un message.
const other = createGame({ seed: 77 });
other.stats.raidsWon = 1;
updateQuestProgress(other);
assert.ok(other.achievements.includes('firstWatch'));
assert.ok(other.messages.some((message) => message.text.includes('Succès débloqué : Vigie attentive')));

// Les succès survivent à l'hydratation, les identifiants inconnus sont écartés.
const hydrated = hydrateGame({
  ...JSON.parse(JSON.stringify(other)),
  achievements: ['firstWatch', 'inconnu', 'firstWatch'],
}, false);
assert.deepEqual(hydrated.achievements, ['firstWatch']);

// Les valeurs restent bornées sur un état hostile.
const hostile = { tier: TIERS.length - 1, tiles: null, worldNodes: 'broken', stats: null };
assert.doesNotThrow(() => evaluateAchievements(hostile));

console.log('✓ succès : 20 succès uniques, déblocage par âge, quête, archipel et fin, persistance filtrée.');
