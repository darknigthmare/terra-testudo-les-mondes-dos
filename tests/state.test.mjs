import assert from 'node:assert/strict';
import { BUILDINGS, MAX_GRID, TIERS } from '../src/data.js';
import {
  activeBounds,
  isTileActive,
  attackNode,
  availableSideQuests,
  canEvolve,
  claimSideQuest,
  createGame,
  deleteSave,
  demolishBuilding,
  evolve,
  exploreNode,
  getActiveProfile,
  getEconomy,
  getTile,
  hasSave,
  hydrateGame,
  loadGame,
  placeBuilding,
  profileSummary,
  relationTier,
  resolveEvent,
  revealedWorldCount,
  SAVE_PROFILES,
  saveGame,
  silenceReady,
  SILENCE_EVENT,
  setActiveProfile,
  focusEnemy,
  simulateCombat,
  upgradeBuilding,
  useCombatPower,
  simulateSecond,
  startExpedition,
  startRaid,
  tradeBonusForRelation,
  tradeWithNode,
  triggerSilenceEvent,
  updateQuestProgress,
  setCourse,
  greetTurtle,
  chooseDoctrine,
  repairAll,
} from '../src/state.js';

function center() {
  return Math.floor(MAX_GRID / 2);
}

function addInfrastructure(state, buildingId) {
  const bounds = activeBounds(state);
  for (let y = bounds.start; y <= bounds.end; y += 1) {
    for (let x = bounds.start; x <= bounds.end; x += 1) {
      const tile = getTile(state, x, y);
      if (!tile.building && isTileActive(state, x, y)) {
        tile.building = { id: buildingId, level: 1, hp: 100, cooldown: 0 };
        return tile;
      }
    }
  }
  throw new Error(`No free tile for ${buildingId}`);
}

function readyToEvolve(seed) {
  const state = createGame({ seed });
  const next = TIERS[1];
  state.prosperity = next.prosperityRequired;
  state.resources.spirit = next.spiritRequired + 20;
  state.growth = next.growthRequired;
  state.harmony = 80;
  state.satiety = 80;
  return state;
}

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

function testNewGame() {
  const state = createGame({ seed: 12345, cityName: 'Test', turtleName: 'Atlas' });
  assert.equal(state.cityName, 'Test');
  assert.equal(state.turtleName, 'Atlas');
  assert.equal(state.tier, 0);
  assert.equal(activeBounds(state).size, 9);
  assert.equal(getTile(state, center(), center()).building.id, 'home');
  assert.equal(getTile(state, center() + 1, center()).terrain, 'fertile');
  assert.equal(getTile(state, center() - 1, center()).terrain, 'forest');
}

function testBuildingAndEconomy() {
  const state = createGame({ seed: 77 });
  const x = center() + 1;
  const y = center();
  const beforeWood = state.resources.wood;
  const result = placeBuilding(state, 'farm', x, y);
  assert.equal(result.ok, true);
  assert.equal(getTile(state, x, y).building.id, 'farm');
  assert.ok(state.resources.wood < beforeWood);
  const economy = getEconomy(state);
  assert.ok(economy.production.food > 1.45, 'fertile ground should boost farm output');
  const occupied = placeBuilding(state, 'well', x, y);
  assert.equal(occupied.ok, false);
}

function testEvolution() {
  const state = readyToEvolve(9);
  assert.equal(canEvolve(state).ok, true);
  const result = evolve(state);
  assert.equal(result.ok, true);
  assert.equal(state.tier, 1);
  assert.equal(activeBounds(state).size, 15);
}

function testExpedition() {
  const state = createGame({ seed: 101 });
  state.nextEventIn = 99999;
  state.nextRaidIn = 99999;
  const result = startExpedition(state, 'shoreForage');
  assert.equal(result.ok, true);
  assert.equal(state.expeditions.length, 1);
  for (let i = 0; i < 40; i += 1) simulateSecond(state, 1);
  assert.equal(state.expeditions.length, 0);
  assert.equal(state.stats.expeditionsCompleted, 1);
}

function testTrade() {
  const state = createGame({ seed: 212 });
  const node = state.worldNodes.find((item) => item.discovered && item.relation >= -25);
  assert.ok(node);
  addInfrastructure(state, node.altitude === 'air' ? 'skyDock' : 'harbor');
  node.relation = 10;
  state.resources.food = 100;
  const beforeVisits = state.stats.worldsVisited;
  const result = tradeWithNode(state, node.id);
  assert.equal(result.ok, true);
  assert.equal(node.visited, true);
  assert.equal(state.stats.worldsVisited, beforeVisits + 1);
}

function testRelationTiersAndTradeBonus() {
  assert.equal(relationTier(60), 'federated');
  assert.equal(relationTier(59), 'allied');
  assert.equal(relationTier(25), 'allied');
  assert.equal(relationTier(24), 'neutral');
  assert.equal(relationTier(0), 'neutral');
  assert.equal(relationTier(-1), 'wary');
  assert.equal(relationTier(-44), 'wary');
  assert.equal(relationTier(-45), 'hostile');
  assert.equal(tradeBonusForRelation(60), 1.3);
  assert.equal(tradeBonusForRelation(30), 1.15);
  assert.equal(tradeBonusForRelation(10), 1);

  const tradeAt = (relation) => {
    const state = createGame({ seed: 808 });
    addInfrastructure(state, 'harbor');
    const node = state.worldNodes[0];
    Object.assign(node, { altitude: 'sea', kind: 'island', preferred: 'trade', relation, discovered: true, defeated: false, cooldown: 0 });
    state.nextEventIn = 99999;
    state.nextRaidIn = 99999;
    state.resources.food = 100;
    state.resources.wood = 0;
    state.resources.stone = 0;
    state.resources.pearls = 0;
    const result = tradeWithNode(state, node.id);
    return { state, result, node };
  };
  const neutral = tradeAt(10);
  const wary = tradeAt(-10);
  const allied = tradeAt(30);
  const federated = tradeAt(65);
  for (const entry of [neutral, wary, allied, federated]) assert.equal(entry.result.ok, true);
  assert.equal(neutral.result.reward.wood, 26, 'échange neutre : butin de base');
  assert.equal(wary.result.reward.wood, 26, 'échange méfiant au-dessus de −25 : butin de base');
  assert.equal(allied.result.reward.wood, Math.round(26 * 1.15), 'allié : butin +15 %');
  assert.equal(federated.result.reward.wood, Math.round(26 * 1.3), 'fédéré : butin +30 %');
  assert.ok(neutral.node.cooldown > 16);
  assert.equal(federated.node.cooldown, 16, 'route permanente des fédérés : retour en 16 s');

  const closedState = createGame({ seed: 809 });
  addInfrastructure(closedState, 'harbor');
  const closedNode = closedState.worldNodes[0];
  Object.assign(closedNode, { altitude: 'sea', kind: 'island', preferred: 'trade', relation: -25, discovered: true, defeated: false, cooldown: 0 });
  closedState.resources.food = 100;
  assert.equal(tradeWithNode(closedState, closedNode.id).ok, false, 'commerce fermé sous −25');
}

function testLongSilenceScene() {
  const makeLate = (seed) => {
    const state = createGame({ seed });
    state.tier = TIERS.length - 1;
    state.nextEventIn = 99999;
    state.nextRaidIn = 99999;
    const leviathan = state.worldNodes[0];
    Object.assign(leviathan, { kind: 'leviathan', discovered: true, visited: true, explored: false, defeated: false, relation: -50, power: 100, cooldown: 0 });
    return { state, leviathan };
  };

  const early = makeLate(901);
  assert.equal(silenceReady(early.state), false, 'la scène attend l’âge elder');
  early.state.tier = TIERS.length - 1;
  early.state.campaign = { ending: 'federation', completedAt: Date.now() };
  assert.equal(silenceReady(early.state), false, 'la scène attend la fin de campagne');
  early.state.campaign.celebrated = true;
  early.leviathan.visited = false;
  assert.equal(silenceReady(early.state), false, 'la scène attend qu’un léviathan soit approché');
  early.leviathan.visited = true;
  assert.equal(silenceReady(early.state), true);

  // Déclenchement par la simulation : la partie se met en pause sur la scène.
  const { state: opening } = makeLate(902);
  opening.campaign = { ending: 'federation', celebrated: true };
  simulateSecond(opening, 1);
  assert.equal(opening.event?.id, 'longSilence');
  assert.equal(opening.event.title, SILENCE_EVENT.title);
  assert.equal(opening.event.choices.length, 3);
  assert.equal(opening.paused, true);
  assert.equal(opening.silence, null);
  const seconds = opening.totalSeconds;
  simulateSecond(opening, 1);
  assert.equal(opening.totalSeconds, seconds, 'la scène met la simulation en pause');
  opening.event = null;
  opening.paused = false;

  // Issue 1 : achever le rêve.
  const end = makeLate(903);
  end.state.campaign = { ending: 'conquest', celebrated: true };
  const other = end.state.worldNodes.find((node) => node !== end.leviathan && node.kind !== 'leviathan');
  assert.ok(other, 'un monde non léviathan accompagne la scène');
  other.defeated = false;
  const otherRelation = other.relation;
  const spiritBefore = end.state.resources.spirit;
  assert.equal(triggerSilenceEvent(end.state), true);
  assert.equal(resolveEvent(end.state, 0).ok, true);
  assert.equal(end.state.silence, 'end');
  assert.deepEqual(end.state.resolvedEvents.at(-1), { id: 'longSilence', choice: 'end' });
  assert.equal(end.state.event, null);
  assert.equal(end.state.paused, false);
  assert.equal(end.leviathan.defeated, true);
  assert.equal(end.leviathan.power, 0);
  assert.ok(end.state.resources.spirit >= spiritBefore + 60 - 0.001);
  assert.equal(other.relation, otherRelation - 8, 'l’archipel se refroidit après l’achèvement');
  assert.equal(triggerSilenceEvent(end.state), false, 'la scène ne se rejoue pas');

  // Issue 2 : endormir le Silence.
  const lull = makeLate(904);
  lull.state.campaign = { ending: 'sanctuary', celebrated: true };
  assert.equal(triggerSilenceEvent(lull.state), true);
  assert.equal(resolveEvent(lull.state, 1).ok, true);
  assert.equal(lull.state.silence, 'lull');
  assert.equal(lull.leviathan.defeated, false);
  assert.equal(lull.leviathan.power, 0);
  assert.equal(lull.leviathan.relation, 0);

  // Issue 3 : le laisser partir.
  const release = makeLate(905);
  release.state.campaign = { ending: 'federation', celebrated: true };
  assert.equal(triggerSilenceEvent(release.state), true);
  assert.equal(resolveEvent(release.state, 2).ok, true);
  assert.equal(release.state.silence, 'release');
  assert.equal(release.leviathan.defeated, false);
  assert.equal(release.leviathan.power, 50);
  assert.equal(release.leviathan.relation, -30);

  // La sauvegarde garde l’issue et l’événement résolu ; une valeur inconnue est effacée.
  const restored = hydrateGame(JSON.parse(JSON.stringify(release.state)), false);
  assert.equal(restored.silence, 'release');
  assert.deepEqual(restored.resolvedEvents.at(-1), { id: 'longSilence', choice: 'release' });
  const corrupted = JSON.parse(JSON.stringify(release.state));
  corrupted.silence = 'inconnue';
  assert.equal(hydrateGame(corrupted, false).silence, null);
}

function testWorldAccessAndCooldowns() {
  const airState = createGame({ seed: 601 });
  const airNode = airState.worldNodes[0];
  Object.assign(airNode, { altitude: 'air', kind: 'manta', preferred: 'air', relation: 10, discovered: true, defeated: false, cooldown: 0 });
  airState.resources.food = 1000;
  airState.nextEventIn = 99999;
  airState.nextRaidIn = 99999;
  assert.equal(tradeWithNode(airState, airNode.id).ok, false, 'air trade requires an air route');
  addInfrastructure(airState, 'skyDock');
  assert.equal(tradeWithNode(airState, airNode.id).ok, true);
  assert.ok(airNode.cooldown > 0);
  assert.equal(tradeWithNode(airState, airNode.id).ok, false, 'trade cannot be spammed during cooldown');
  simulateSecond(airState, airNode.cooldown + 1);
  assert.equal(tradeWithNode(airState, airNode.id).ok, true, 'trade reopens after cooldown');

  const seaState = createGame({ seed: 602 });
  const seaNode = seaState.worldNodes[0];
  Object.assign(seaNode, { altitude: 'sea', kind: 'island', relation: 0, discovered: true, defeated: false, cooldown: 0 });
  seaState.resources.food = 1000;
  assert.equal(exploreNode(seaState, seaNode.id).ok, false, 'sea exploration requires a port');
  addInfrastructure(seaState, 'harbor');
  assert.equal(exploreNode(seaState, seaNode.id).ok, true);
  assert.equal(exploreNode(seaState, seaNode.id).ok, false, 'exploration cannot be spammed during cooldown');

  const attackState = createGame({ seed: 603 });
  const attackNodeRef = attackState.worldNodes[0];
  Object.assign(attackNodeRef, { altitude: 'air', relation: 0, discovered: true, defeated: false, cooldown: 0 });
  attackState.resources.food = 1000;
  attackState.resources.pearls = 100;
  const foodBefore = attackState.resources.food;
  assert.equal(attackNode(attackState, attackNodeRef.id, 'air').ok, false, 'air assault requires an air route');
  assert.equal(attackState.resources.food, foodBefore, 'failed assault does not consume resources');
  addInfrastructure(attackState, 'skyDock');
  assert.equal(attackNode(attackState, attackNodeRef.id, 'air').ok, true);
  assert.equal(attackState.combat.sourceNodeId, attackNodeRef.id);
  assert.ok(attackNodeRef.cooldown > 0);
}

function testWorldPowerScalesRaid() {
  const threat = (power) => {
    const state = createGame({ seed: 700 });
    state.tier = 2;
    state.prosperity = 300;
    state.totalSeconds = 50;
    const source = { id: 'test-source', power };
    assert.equal(startRaid(state, 'sea', source).ok, true);
    return state.combat.enemies.reduce((total, enemy) => total + enemy.maxHp + enemy.damage, 0);
  };
  const lowPowerThreat = threat(10);
  const highPowerThreat = threat(130);
  assert.ok(highPowerThreat > lowPowerThreat * 1.2, 'displayed world power must materially increase raid threat');
}

function testEvolutionBlockedDuringCrises() {
  const pending = readyToEvolve(801);
  pending.pendingRaid = { type: 'sea', countdown: 8 };
  assert.equal(canEvolve(pending).ok, false);
  assert.equal(evolve(pending).ok, false);
  assert.equal(pending.tier, 0);

  const eventState = readyToEvolve(802);
  eventState.event = { id: 'test-event' };
  assert.equal(canEvolve(eventState).ok, false);
  assert.equal(evolve(eventState).ok, false);
  assert.equal(eventState.tier, 0);

  const combatState = readyToEvolve(803);
  combatState.vitality = 1;
  assert.equal(startRaid(combatState, 'sea').ok, true);
  assert.equal(canEvolve(combatState).ok, false);
  assert.equal(evolve(combatState).ok, false);
  assert.equal(combatState.vitality, 1, 'evolution cannot heal the turtle during combat');
  assert.equal(combatState.tier, 0);
}

function testNewestSaveWinsAndFallbackWorks() {
  globalThis.localStorage = memoryStorage();
  const state = createGame({ seed: 901 });
  state.resources.wood = 111;
  assert.equal(saveGame(state, false), true);
  state.resources.wood = 222;
  assert.equal(saveGame(state, true), true);
  assert.equal(loadGame().resources.wood, 222, 'newer autosave must win over an older manual save');

  localStorage.setItem('terra-testudo-save-v1', '{invalid json');
  assert.equal(loadGame().resources.wood, 222, 'valid autosave must survive a malformed manual save');
}

function testMalformedHydrationIsSanitized() {
  const source = createGame({ seed: 902 });
  const malformed = JSON.parse(JSON.stringify(source));
  Object.assign(malformed, {
    cityName: 123,
    turtleName: [],
    difficulty: 'impossible',
    tier: 99,
    population: -50,
    prosperity: 'not-a-number',
    growth: -100,
    harmony: 999,
    vitality: 'broken',
    satiety: -4,
    day: 0,
    dayProgress: 2,
    totalSeconds: -5,
    gameSpeed: 99,
    weather: {},
    resources: { wood: '12.5', stone: -8, food: 'broken', spirit: null, pearls: Infinity, parts: {} },
    stats: 'broken',
    questProgress: [],
    completedQuests: ['unknown-quest'],
    claimedQuests: ['firstFarm', 'unknown-quest'],
    worldNodes: [null, { id: 'duplicate' }, { id: 'duplicate' }],
    messages: [null, { text: 7 }, { id: 8, text: 'Message restauré', tone: 'invalid', at: -2 }],
    expeditions: [{ dataId: 'missing' }],
    combat: { enemies: [{ id: 'missing' }] },
    pendingRaid: { type: 'invalid', countdown: 'soon' },
    selectedWorldNodeId: 'missing',
    paused: true,
    event: { id: 'stale-event' },
  });
  const centerIndex = center() * MAX_GRID + center();
  malformed.tiles[centerIndex] = { x: 'wrong', y: 999, terrain: 'void', building: { id: 'missing' }, damage: 'broken' };

  const state = hydrateGame(malformed, false);
  assert.ok(state);
  assert.equal(state.tier, TIERS.length - 1);
  assert.equal(activeBounds(state).size, MAX_GRID);
  assert.equal(state.cityName, 'Havre-d’Écaille');
  assert.equal(state.turtleName, 'Oroméa');
  assert.equal(state.difficulty, 'voyage');
  assert.deepEqual(state.resources, { wood: 12.5, stone: 0, food: 105, spirit: 12, pearls: 7, parts: 0 });
  assert.equal(state.population, 1);
  assert.equal(state.prosperity, 14);
  assert.equal(state.growth, 0);
  assert.equal(state.harmony, 100);
  assert.equal(state.satiety, 0);
  assert.equal(state.day, 1);
  assert.equal(state.dayProgress, 0.999999);
  assert.equal(state.totalSeconds, 0);
  assert.equal(state.gameSpeed, 1);
  assert.equal(state.weather, 'Clair');
  assert.equal(state.paused, false);
  assert.equal(state.event, null);
  assert.equal(state.pendingRaid, null);
  assert.equal(state.combat, null);
  assert.equal(state.selectedWorldNodeId, null);
  assert.equal(state.tiles.length, MAX_GRID * MAX_GRID);
  assert.equal(state.tiles[centerIndex].x, center());
  assert.equal(state.tiles[centerIndex].y, center());
  assert.equal(state.tiles[centerIndex].terrain, 'grass');
  assert.equal(state.tiles[centerIndex].building, null);
  assert.equal(state.worldNodes.length, 9);
  assert.equal(new Set(state.worldNodes.map((node) => node.id)).size, 9);
  assert.ok(state.messages.every((message) => typeof message.text === 'string' && Number.isFinite(message.at)));
  assert.ok(!state.completedQuests.includes('unknown-quest'));
  assert.deepEqual(state.claimedQuests, ['firstFarm']);
  assert.equal(state.expeditions.length, 0);
  state.nextEventIn = 99999;
  state.nextRaidIn = 99999;
  assert.doesNotThrow(() => simulateSecond(state, 1));
  assert.ok(Object.values(state.resources).every(Number.isFinite));
}

function testMalformedNewestSaveDoesNotMaskAutosave() {
  globalThis.localStorage = memoryStorage();
  const garbage = { seed: 999, savedAt: Number.MAX_SAFE_INTEGER, resources: {}, tiles: [] };
  localStorage.setItem('terra-testudo-save-v1', JSON.stringify(garbage));
  assert.equal(hasSave(), false, 'structurally invalid snapshots are not advertised as resumable');

  const valid = createGame({ seed: 903 });
  valid.resources.wood = 333;
  assert.equal(saveGame(valid, true), true);
  assert.equal(hasSave(), true);
  assert.equal(loadGame().resources.wood, 333, 'invalid newer manual snapshot must not mask a valid autosave');
}

function testDemolitionRemovesBuildingProgress() {
  const state = createGame({ seed: 904 });
  state.resources.wood = 1000;
  state.resources.stone = 1000;
  const baseline = { prosperity: state.prosperity, growth: state.growth };
  const x = center() + 1;
  const y = center();

  assert.equal(placeBuilding(state, 'farm', x, y).ok, true);
  assert.ok(state.prosperity > baseline.prosperity);
  assert.ok(state.growth > baseline.growth);
  assert.equal(demolishBuilding(state, x, y).ok, true);
  assert.equal(state.prosperity, baseline.prosperity);
  assert.equal(state.growth, baseline.growth);
  assert.equal(placeBuilding(state, 'farm', x, y).ok, true);
  assert.equal(demolishBuilding(state, x, y).ok, true);
  assert.equal(state.prosperity, baseline.prosperity, 'repeated construction-demolition cannot farm prosperity');
  assert.equal(state.growth, baseline.growth, 'repeated construction-demolition cannot farm growth');

  assert.equal(placeBuilding(state, 'farm', x, y).ok, true);
  const legacy = JSON.parse(JSON.stringify(state));
  delete legacy.tiles[y * MAX_GRID + x].building.progressContribution;
  const migrated = hydrateGame(legacy, false);
  assert.ok(migrated.tiles[y * MAX_GRID + x].building.progressContribution, 'old buildings receive a derived contribution');
  assert.equal(demolishBuilding(migrated, x, y).ok, true);
  assert.equal(migrated.prosperity, baseline.prosperity);
  assert.equal(migrated.growth, baseline.growth);
}

function testExplorationFirstVisitAndRecurringRewards() {
  const state = createGame({ seed: 905 });
  const node = state.worldNodes[0];
  Object.assign(node, {
    altitude: 'sea',
    kind: 'island',
    discovered: true,
    visited: false,
    explored: false,
    explorationCount: 0,
    defeated: false,
    cooldown: 0,
  });
  addInfrastructure(state, 'harbor');
  state.resources.food = 1000;
  state.nextEventIn = 99999;
  state.nextRaidIn = 99999;
  const knownBefore = state.worldNodes.filter((item) => item.discovered).length;

  const first = exploreNode(state, node.id);
  assert.equal(first.ok, true);
  assert.equal(first.firstExploration, true);
  assert.deepEqual(first.reward, { wood: 36, stone: 32, spirit: 14, growth: 9 });
  assert.equal(node.explorationCount, 1);
  const knownAfterFirst = state.worldNodes.filter((item) => item.discovered).length;
  assert.equal(knownAfterFirst, knownBefore + 1);
  assert.equal(exploreNode(state, node.id).ok, false, 'cooldown still gates repeat exploration');

  simulateSecond(state, node.cooldown + 1);
  const recurring = exploreNode(state, node.id);
  assert.equal(recurring.ok, true);
  assert.equal(recurring.firstExploration, false);
  assert.deepEqual(recurring.reward, { wood: 9, stone: 8, spirit: 3, growth: 2 });
  assert.equal(node.explorationCount, 2);
  assert.equal(state.worldNodes.filter((item) => item.discovered).length, knownAfterFirst, 'repeat exploration does not reveal another world');

  const legacy = createGame({ seed: 906 });
  const legacyNode = legacy.worldNodes[0];
  legacyNode.visited = true;
  delete legacyNode.explored;
  delete legacyNode.explorationCount;
  const migrated = hydrateGame(JSON.parse(JSON.stringify(legacy)), false);
  assert.equal(migrated.worldNodes[0].explored, true, 'visited legacy worlds cannot reclaim the full discovery reward');
  assert.equal(migrated.worldNodes[0].explorationCount, 1);
}

function testHomeNeighborSupportIsUseful() {
  const adjacent = createGame({ seed: 907 });
  const remote = createGame({ seed: 907 });
  const market = { id: 'market', level: 1, hp: 100, cooldown: 0 };
  getTile(adjacent, center() + 1, center()).building = { ...market };
  const bounds = activeBounds(remote);
  getTile(remote, bounds.end, center()).building = { ...market };
  const adjacentEconomy = getEconomy(adjacent);
  const remoteEconomy = getEconomy(remote);
  assert.equal(adjacentEconomy.housing, remoteEconomy.housing + 1, 'supported homes gain one housing per adjacent civic building');
  assert.equal(adjacentEconomy.harmonyBonus, remoteEconomy.harmonyBonus + 2, 'supported homes improve harmony');
}

function testCombatVictory() {
  const state = createGame({ seed: 333 });
  state.nextEventIn = 99999;
  state.nextRaidIn = 99999;
  const bounds = activeBounds(state);
  let placed = 0;
  for (let y = bounds.start; y <= bounds.end && placed < 14; y += 1) {
    for (let x = bounds.start; x <= bounds.end && placed < 14; x += 1) {
      const tile = getTile(state, x, y);
      if (!tile.building && isTileActive(state, x, y)) {
        tile.building = { id: 'stormCannon', level: 1, hp: 100, cooldown: 0 };
        placed += 1;
      }
    }
  }
  assert.equal(BUILDINGS.stormCannon.targets.includes('sea'), true);
  assert.equal(startRaid(state, 'sea').ok, true);
  for (let i = 0; i < 2000 && !state.combat.outcome; i += 1) simulateCombat(state, 0.05);
  assert.equal(state.combat.outcome, 'victory');
  assert.equal(state.stats.raidsWon, 1);
}

function raidWith(tier = 1) {
  const state = createGame({ seed: 41 });
  state.tier = tier;
  for (const key of Object.keys(state.resources)) state.resources[key] = 5000;
  assert.equal(startRaid(state, 'sea').ok, true);
  return state;
}

function testCombatPowers() {
  const state = raidWith();
  const [target] = state.combat.enemies;
  target.distance = 0.4;
  const { hp } = target;
  const { spirit } = state.resources;
  assert.equal(useCombatPower(state, 'surge').ok, true);
  assert.ok(target.hp < hp && target.distance > 0.4, 'le ressac blesse et repousse');
  assert.ok(state.resources.spirit < spirit, 'le ressac coûte de l’essence');
  assert.equal(useCombatPower(state, 'surge').ok, false, 'le ressac se recharge');
  simulateCombat(state, 20);
  assert.equal(state.combat.powers.surge, 0);

  // Le même assaut coûte bien moins de vitalité une fois la tête rentrée.
  const breach = (shielded) => {
    const run = raidWith();
    run.combat.enemies = run.combat.enemies.slice(0, 1);
    Object.assign(run.combat.enemies[0], { distance: 0.141, hp: 9999, maxHp: 9999, speed: 1, salvo: 'done' });
    if (shielded) assert.equal(useCombatPower(run, 'shell').ok, true);
    simulateCombat(run, 0.05);
    return run.combat.damageTaken;
  };
  assert.ok(Math.abs(breach(true) / breach(false) - 0.3) < 0.01);

  const poor = raidWith();
  poor.resources.wood = 0;
  assert.equal(useCombatPower(poor, 'volley').ok, false);
  assert.equal(poor.combat.powers.volley, 0, 'un refus ne lance pas la recharge');
  assert.equal(useCombatPower(createGame({ seed: 1 }), 'surge').ok, false, 'pas de pouvoir hors raid');
  assert.equal(useCombatPower(raidWith(), 'inconnu').ok, false);
}

function testEnemyFire() {
  // Les tirs entament le choc final : arrivé au contact, le total reste celui d'avant.
  const siege = (guard = false) => {
    const run = raidWith();
    run.combat.enemies = run.combat.enemies.slice(0, 1);
    const [enemy] = run.combat.enemies;
    Object.assign(enemy, { distance: 1, hp: 1e6, maxHp: 1e6, id: 'rammer', speed: 0.06, damage: 20, salvo: 'done' });
    run.vitality = 1e4;
    let shots = 0;
    const seen = new Set();
    let before = 0;
    for (let i = 0; i < 1000 && !run.combat.outcome; i += 1) {
      if (guard) run.combat.shellTime = 5;
      simulateCombat(run, 0.05);
      for (const shot of run.combat.projectiles) if (shot.fromId && !seen.has(shot.id)) { seen.add(shot.id); shots += 1; }
      if (!enemy.breached) before = run.combat.damageTaken;
    }
    return { shots, before, total: run.combat.damageTaken, left: run.combat.projectiles.length };
  };
  const open = siege();
  assert.ok(open.shots >= 2 && open.before > 0, 'l’assaillant tire en approchant');
  assert.ok(open.before <= open.total * 0.11, 'les tirs restent une part limitée');
  const contact = raidWith();
  contact.combat.enemies = contact.combat.enemies.slice(0, 1);
  contact.vitality = 1e4;
  Object.assign(contact.combat.enemies[0], { distance: 0.141, hp: 1e6, maxHp: 1e6, id: 'rammer', speed: 1, damage: 20, salvo: 'done' });
  simulateCombat(contact, 0.05);
  assert.ok(open.total <= contact.combat.damageTaken + 1e-6, 'un raid qui passe ne fait pas plus de dégâts');
  assert.ok(siege(true).before < open.before * 0.31, 'le repli protège aussi des tirs');
  assert.equal(open.left, 0, 'aucun tir ne reste figé à la fin');

  const saved = raidWith();
  Object.assign(saved.combat.enemies[0], { spent: 0.06, reload: 1.5 });
  const copy = hydrateGame(JSON.parse(JSON.stringify(saved)), false).combat.enemies[0];
  assert.deepEqual([copy.spent, copy.reload], [0.06, 1.5], 'recharger la partie ne rend pas les tirs');
}

function testFocusAndCaptain() {
  assert.equal(raidWith(0).combat.enemies.some((enemy) => enemy.captain), false, 'pas de capitaine au premier âge');
  const state = raidWith(2);
  assert.equal(state.combat.enemies.filter((enemy) => enemy.captain).length, 1);
  assert.ok(state.combat.enemies.length >= 2);
  const center = state.tiles.find((tile) => tile.building);
  center.building = { id: 'watchtower', level: 1, hp: 100, cooldown: 0 };
  const [near, far] = state.combat.enemies;
  near.distance = 0.3;
  far.distance = 0.5;
  assert.equal(focusEnemy(state, far.uid).focused, true);
  simulateCombat(state, 0.01);
  assert.equal(state.combat.projectiles.at(-1).targetId, far.uid, 'les défenses visent la cible désignée');
  assert.equal(focusEnemy(state, far.uid).focused, false, 'désigner deux fois annule');
  const copy = hydrateGame(JSON.parse(JSON.stringify(state)), false);
  assert.equal(copy.combat.enemies[0].captain, true);
  const legacy = JSON.parse(JSON.stringify(state));
  for (const key of ['powers', 'focusId', 'shellTime', 'volleyTime']) delete legacy.combat[key];
  const restored = hydrateGame(legacy, false);
  assert.deepEqual(restored.combat.powers, { surge: 0, shell: 0, volley: 0 }, 'un raid sauvegardé avant 1.5 reprend');
  simulateCombat(restored, 0.1);
}

function testBuildingUpgrades() {
  const state = createGame({ seed: 9 });
  const tile = state.tiles.find((item) => item.building);
  for (const key of Object.keys(state.resources)) state.resources[key] = 5000;
  assert.equal(upgradeBuilding(state, tile.x, tile.y).ok, false, 'rang 2 fermé au premier âge');
  state.tier = 2;
  const before = { housing: getEconomy(state).housing, prosperity: state.prosperity, growth: state.growth };
  assert.equal(upgradeBuilding(state, tile.x, tile.y).ok, true);
  assert.equal(upgradeBuilding(state, tile.x, tile.y).ok, true);
  assert.equal(upgradeBuilding(state, tile.x, tile.y).ok, false, 'trois rangs au plus');
  assert.ok(getEconomy(state).housing > before.housing);
  assert.ok(state.prosperity > before.prosperity);

  const other = state.tiles.find((item) => !item.building && item.terrain === 'grass' && Math.abs(item.x - tile.x) + Math.abs(item.y - tile.y) === 2);
  const start = { ...state.resources };
  const progress = state.prosperity;
  assert.equal(placeBuilding(state, 'home', other.x, other.y).ok, true);
  assert.equal(upgradeBuilding(state, other.x, other.y).ok, true);
  assert.equal(demolishBuilding(state, other.x, other.y).ok, true);
  assert.ok(Object.keys(start).every((key) => state.resources[key] <= start[key]), 'démolir ne crée jamais de matériaux');
  assert.ok(Math.abs(state.prosperity - progress) < 1e-6, 'démolir retire tout le prestige du rang');
  state.tiles.find((item) => item.building).building.level = 10;
  assert.equal(hydrateGame(JSON.parse(JSON.stringify(state)), false).tiles.find((item) => item.building).building.level, 3);
}

function testSettingsPersistence() {
  const state = createGame({ seed: 99 });
  state.settings = { reduceMotion: true, graphics: 'light', textScale: 1.3, highContrast: true, soundVolume: 0.35, ambientVolume: 0, musicVolume: 0.25, confirmDestructive: false };
  const copy = hydrateGame(JSON.parse(JSON.stringify(state)), false);
  assert.deepEqual(copy.settings, { reduceMotion: true, graphics: 'light', textScale: 1.3, highContrast: true, soundVolume: 0.35, ambientVolume: 0, musicVolume: 0.25, confirmDestructive: false });

  const hostile = JSON.parse(JSON.stringify(state));
  hostile.settings = { reduceMotion: 'yes', graphics: 'ultra', textScale: 9, highContrast: 1, soundVolume: 4, ambientVolume: -2, musicVolume: 7, confirmDestructive: 'non' };
  const repaired = hydrateGame(hostile, false);
  assert.deepEqual(repaired.settings, { reduceMotion: false, graphics: 'auto', textScale: 1, highContrast: false, soundVolume: 1, ambientVolume: 0, musicVolume: 1, confirmDestructive: true });
  assert.deepEqual(createGame({ seed: 7 }).settings, { reduceMotion: false, graphics: 'auto', textScale: 1, highContrast: false, soundVolume: 0.8, ambientVolume: 0.6, musicVolume: 0.7, confirmDestructive: true });
}

function testSaveProfiles() {
  globalThis.localStorage = memoryStorage();
  assert.deepEqual(SAVE_PROFILES, [1, 2, 3]);
  assert.equal(getActiveProfile(), 1, 'le profil 1 reste le profil historique par défaut');
  assert.equal(profileSummary(1).empty, true);
  assert.equal(profileSummary(2).empty, true);
  assert.equal(setActiveProfile(9), false, 'un profil inconnu est refusé');

  const first = createGame({ seed: 71 });
  first.resources.wood = 120;
  assert.equal(saveGame(first, false), true);
  assert.equal(setActiveProfile(2), true);
  assert.equal(profileSummary(2).empty, true, 'un profil neuf ne voit pas la partie du profil 1');
  assert.equal(hasSave(), false);
  const second = createGame({ seed: 72, cityName: 'Second' });
  second.resources.wood = 240;
  assert.equal(saveGame(second, false), true);

  setActiveProfile(3);
  const third = createGame({ seed: 73, cityName: 'Troisieme' });
  assert.equal(saveGame(third, true), true);
  assert.equal(hasSave(), true, 'une autosauvegarde seule suffit à reprendre un profil');
  assert.equal(loadGame().cityName, 'Troisieme');

  setActiveProfile(2);
  assert.equal(loadGame().resources.wood, 240);
  assert.equal(loadGame().cityName, 'Second');
  const summary = profileSummary(2);
  assert.equal(summary.empty, false);
  assert.equal(summary.cityName, 'Second');
  assert.equal(summary.tier, 0);
  assert.equal(summary.day, 1);

  setActiveProfile(1);
  assert.equal(loadGame().resources.wood, 120, 'le profil 1 garde sa partie intacte');
  assert.equal(hasSave(3), true);
  deleteSave(2);
  assert.equal(hasSave(2), false);
  assert.equal(hasSave(1), true);
  assert.equal(hasSave(3), true);
  deleteSave(1);
  deleteSave(3);
  globalThis.localStorage.removeItem('terra-testudo-profile-v1');
  assert.equal(getActiveProfile(), 1);
}

function testSideQuests() {
  const state = createGame({ seed: 808 });
  assert.deepEqual(state.completedSideQuests, []);
  assert.equal(availableSideQuests(state).length, 0, 'les objectifs d’archipel attendent le deuxième âge');

  state.tier = 1;
  updateQuestProgress(state);
  assert.equal(availableSideQuests(state).length, 3);

  state.stats.trades = 4;
  updateQuestProgress(state);
  assert.ok(state.completedSideQuests.includes('shellLeague'));
  assert.equal(claimSideQuest(state, 'shellLeague').ok, true);
  assert.equal(claimSideQuest(state, 'shellLeague').ok, false, 'une récompense ne se reçoit qu’une fois');
  assert.equal(state.claimedSideQuests.filter((id) => id === 'shellLeague').length, 1);

  const copy = hydrateGame(JSON.parse(JSON.stringify(state)), false);
  assert.deepEqual(copy.claimedSideQuests, ['shellLeague']);
  assert.ok(copy.completedSideQuests.includes('shellLeague'));

  const corrupted = JSON.parse(JSON.stringify(state));
  corrupted.claimedSideQuests = ['inconnue', 'shellLeague', 'shellLeague'];
  corrupted.completedSideQuests = ['inconnue', 'shellLeague'];
  const repaired = hydrateGame(corrupted, false);
  assert.deepEqual(repaired.claimedSideQuests, ['shellLeague']);
  assert.deepEqual(repaired.completedSideQuests, ['shellLeague']);
}

function testWorldRevealForecast() {
  const state = createGame({ seed: 515 });
  assert.equal(revealedWorldCount(state, 0), 3, 'le Tortillon connaît les trois premiers mondes');
  assert.equal(revealedWorldCount(state, 1), 5);
  assert.equal(revealedWorldCount(state, 2), 7);
  assert.equal(revealedWorldCount(state, 3), 9);
  assert.equal(revealedWorldCount(state, 4), 9, 'l’archipel est complet avant le dernier âge');
  assert.equal(revealedWorldCount(state), revealedWorldCount(state, state.tier));
}

function testRoundCityKeepsLegacySaves() {
  // Avant la 1.6, la cité était un carré de 21 cases au plus : 7, 11, 15, 19 puis 21.
  [7, 11, 15, 19, 21].forEach((side, tier) => {
    const legacy = createGame({ seed: 77 });
    const from = (MAX_GRID - 21) / 2;
    legacy.tier = tier;
    legacy.tiles = [];
    for (let y = 0; y < 21; y += 1) for (let x = 0; x < 21; x += 1) {
      const built = Math.max(Math.abs(x - 10), Math.abs(y - 10)) <= (side - 1) / 2;
      const { terrain } = getTile(createGame({ seed: 77 }), x + from, y + from);
      legacy.tiles.push({ x, y, terrain, building: built ? { id: 'home', level: 1, hp: 100 } : null, damage: 0 });
    }
    const loaded = hydrateGame(JSON.parse(JSON.stringify(legacy)), false);
    const homes = loaded.tiles.filter((tile) => tile.building);
    assert.equal(homes.length, side ** 2, 'aucun bâtiment perdu');
    assert.ok(homes.every((tile) => isTileActive(loaded, tile.x, tile.y)), 'tous restent sur la carapace');
    assert.ok(loaded.tiles.every((tile, index) => index === tile.y * MAX_GRID + tile.x));
  });
  assert.equal(isTileActive({ tier: 4 }, 0, 0), false, 'les coins du carré restent à la mer');
}

function testHydration() {
  const state = createGame({ seed: 456, cityName: 'Persistante' });
  state.resources.wood = 321;
  const copy = hydrateGame(JSON.parse(JSON.stringify(state)), false);
  assert.equal(copy.cityName, 'Persistante');
  assert.equal(copy.resources.wood, 321);
  assert.equal(copy.tiles.length, MAX_GRID * MAX_GRID);
}

function testCaptainSalvo() {
  const charging = () => {
    const state = raidWith(2);
    state.vitality = 1e4;
    const captain = Object.assign(state.combat.enemies[0], { captain: true, id: 'skiff', distance: 0.8, hp: 1e6, maxHp: 1e6, damage: 50 });
    state.combat.enemies = [captain];
    simulateCombat(state, 0.1);
    assert.ok(captain.salvo > 0, 'le capitaine s’arrête et charge');
    return { state, captain };
  };
  const plain = charging();
  const { distance } = plain.captain;
  const before = plain.state.vitality;
  simulateCombat(plain.state, 1);
  assert.equal(plain.captain.distance, distance, 'il n’avance pas pendant la charge');
  for (let i = 0; i < 30 && plain.captain.salvo !== 'done'; i += 1) simulateCombat(plain.state, 0.1);
  assert.equal(plain.captain.salvo, 'done');
  assert.ok(plain.state.vitality < before, 'la salve blesse la tortue');

  const guarded = charging();
  guarded.captain.salvo = 0.05;
  assert.equal(useCombatPower(guarded.state, 'shell').ok, true);
  simulateCombat(guarded.state, 0.1);
  assert.ok(guarded.captain.hp <= 1e6 * 0.79, 'le Repli renvoie la salve');

  const broken = charging();
  assert.equal(useCombatPower(broken.state, 'surge').ok, true);
  assert.equal(broken.captain.salvo, 'broken', 'le Ressac brise la charge');
  const copy = hydrateGame(JSON.parse(JSON.stringify(broken.state)), false);
  assert.equal(copy.combat.enemies[0].salvo, 'broken', 'la charge brisée survit à la sauvegarde');
}

function testVoyage() {
  const state = createGame({ seed: 12 });
  Object.assign(state, { tier: 4, nextRaidIn: 9999, nextEventIn: 9999, vitality: 500 });
  state.resources.food = 4000;
  assert.equal(setCourse(state, 'basalte').ok, false, 'on ne saute pas d’eau en eau');
  const pearls = () => getEconomy(state).production.pearls;
  const route = ['varech', 'atolls', 'basalte', 'courants', 'fosses', 'ecume'];
  for (const id of route) {
    const { food } = state.resources;
    assert.equal(setCourse(state, id).ok, true, id);
    assert.ok(state.resources.food < food, 'la route coûte des vivres');
    assert.equal(setCourse(state, id).ok, false, 'un seul cap à la fois');
    for (let i = 0; i < 90 && state.voyage.heading; i += 1) {
      Object.assign(state, { nextRaidIn: 9999, nextEventIn: 9999, pendingRaid: null, combat: null, event: null });
      simulateSecond(state, 1);
    }
    assert.equal(state.voyage.region, id);
  }
  assert.equal(state.voyage.tours, 1, 'le tour se boucle au retour');
  assert.equal(state.voyage.known.length, 6);
  assert.deepEqual(state.voyage.seen, ['ecume'], 'un nouveau tour commence');
  const base = pearls();
  state.voyage.region = 'fosses';
  assert.ok(Math.abs(pearls() - base * 1.18) < 1e-6 + base * 0.01, 'les Fosses donnent 18 % de perles');
  Object.assign(state, { tier: 0 });
  state.voyage.region = 'ecume';
  assert.match(setCourse(state, 'fosses').reason, /rang/, 'les Fosses attendent la citadelle');
  const spoiled = hydrateGame({ ...JSON.parse(JSON.stringify(state)), voyage: { region: '__proto__', heading: 'ecume', remaining: 1e9, known: ['x', 4], tours: -3 }, doctrine: 'constructor', scars: { count: 99, mended: 200 } }, false);
  assert.deepEqual(spoiled.voyage, { region: 'ecume', heading: null, remaining: 0, seen: ['ecume'], known: ['ecume'], tours: 0 });
  assert.equal(spoiled.doctrine, null);
  assert.ok(spoiled.scars.count <= 6 && spoiled.scars.mended <= spoiled.scars.count);
  const { voyage, doctrine, scars, greetedOn, ...old } = JSON.parse(JSON.stringify(state));
  assert.equal(hydrateGame(old, false).voyage.region, 'ecume', 'une sauvegarde 2.x repart de la Mer d’Écume');
}

function testBondAndDoctrine() {
  const state = createGame({ seed: 13 });
  const { harmony } = state;
  assert.equal(greetTurtle(state).fresh, true);
  assert.ok(state.harmony > harmony || harmony === 100);
  assert.equal(greetTurtle(state).fresh, false, 'une seule réponse par jour');
  assert.equal(chooseDoctrine(state, 'sea').ok, false, 'une doctrine demande l’âge nomade');
  state.tier = 1;
  state.resources.spirit = 50;
  assert.equal(chooseDoctrine(state, 'sea').ok, true);
  assert.equal(state.resources.spirit, 50, 'le premier choix est libre');
  assert.equal(chooseDoctrine(state, 'air').ok, true);
  assert.equal(state.resources.spirit, 10, 'en changer coûte 40 essence');
  assert.equal(chooseDoctrine(state, 'toString').ok, false);

  assert.equal(repairAll(state).ok, false, 'rien à réparer');
  const homes = state.tiles.filter((tile) => tile.building);
  for (const tile of homes) tile.building.hp = 40;
  for (const key of Object.keys(state.resources)) state.resources[key] = 5000;
  assert.equal(repairAll(state).repaired, homes.length);
  assert.ok(homes.every((tile) => tile.building.hp === 100));
}

const tests = [
  testNewGame,
  testBuildingAndEconomy,
  testEvolution,
  testExpedition,
  testTrade,
  testRelationTiersAndTradeBonus,
  testLongSilenceScene,
  testWorldAccessAndCooldowns,
  testWorldPowerScalesRaid,
  testEvolutionBlockedDuringCrises,
  testNewestSaveWinsAndFallbackWorks,
  testMalformedHydrationIsSanitized,
  testMalformedNewestSaveDoesNotMaskAutosave,
  testDemolitionRemovesBuildingProgress,
  testExplorationFirstVisitAndRecurringRewards,
  testHomeNeighborSupportIsUseful,
  testCombatVictory,
  testCombatPowers,
  testEnemyFire,
  testFocusAndCaptain,
  testCaptainSalvo,
  testVoyage,
  testBondAndDoctrine,
  testBuildingUpgrades,
  testSettingsPersistence,
  testSaveProfiles,
  testSideQuests,
  testWorldRevealForecast,
  testHydration,
  testRoundCityKeepsLegacySaves,
];

for (const test of tests) {
  test();
  console.log(`✓ ${test.name}`);
}
console.log(`\n${tests.length} tests réussis.`);
