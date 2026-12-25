#!/usr/bin/env node
// Harnais de simulation headless : joue N parties avec les règles réelles de
// `src/state.js` (aucun rendu, aucun DOM) et sort les courbes de rythme.
//
//   node scripts/simulate.mjs --games 3000
//   node scripts/simulate.mjs --games 200 --max-minutes 90 --difficulty tempete
//   node scripts/simulate.mjs --cadence humain --games 200
//   node scripts/simulate.mjs --cadence humain --difficulties all --games 200
//     → une série par difficulté, plus comparison.json à la racine de --out
//
// Le joueur automatique suit une politique fixe et documentée plus bas : il ne
// triche pas, il ne connaît que l'état public et les actions du jeu. Le but est
// de comparer des centaines de graines, pas de trouver le meilleur build.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { BUILDINGS, EXPEDITIONS, RANDOM_EVENTS, TIERS } from '../src/data.js';
import { neighbours } from '../src/voyage.js';
import {
  activeBounds,
  activeTiles as awakeTiles,
  buildingCostAt,
  canAfford,
  canEvolve,
  claimQuest,
  closeCombat,
  countBuildings,
  createGame,
  evolutionShortfalls,
  evolve,
  expeditionAvailable,
  feedTurtle,
  getEconomy,
  getTile,
  isTileActive,
  mulberry32,
  placeBuilding,
  repairBuilding,
  setCourse,
  resolveEvent,
  simulateSecond,
  startExpedition,
} from '../src/state.js';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MAX_TIER = TIERS.length - 1;
const RESOURCES = ['wood', 'stone', 'food', 'spirit', 'pearls', 'parts'];
const BLOCKER_LABELS = {
  prosperity: 'prospérité',
  spirit: 'essence',
  growth: 'croissance',
  harmony: 'harmonie',
  satiety: 'satiété',
  event: 'événement',
  raid: 'raid',
};

// Terrain qui maximise chaque bâtiment, pour que le bot ne gaspille pas un
// terreau fertile avec une carrière.
const PREFERRED_TERRAIN = {
  farm: 'fertile',
  lumberCamp: 'forest',
  quarry: 'rock',
  temple: 'spring',
  worldRoot: 'spring',
  greatMarket: 'fertile',
  reservoir: 'fertile',
};

const DIFFICULTIES = ['conte', 'voyage', 'tempete'];

// La cadence rapide est celle du bot de réglage : elle sert à comparer les
// profils entre eux. La cadence humaine ajoute du temps entre les décisions et
// limite chaque décision à une seule construction. Elle ne modifie aucune
// règle de jeu : elle change seulement le rythme du joueur simulé.
const CADENCES = {
  bot: {
    label: 'Rapide (bot)',
    description: 'une décision toutes les 6 s, deux bâtiments maximum par décision',
    decisionEvery: 6,
    builds: 2,
    maxMinutes: 240,
  },
  humain: {
    label: 'Humaine',
    description: 'une décision toutes les 90 s, un bâtiment maximum par décision',
    decisionEvery: 90,
    builds: 1,
    maxMinutes: 600,
  },
};

const DEFAULTS = {
  games: 500,
  seed: 20261120,
  maxMinutes: 240,
  decisionEvery: 6,
  builds: 2,
  bucketSeconds: 300,
  difficulty: 'voyage',
  cadence: 'bot',
  bot: 'equilibre',
  bots: null,
  difficulties: null,
  out: join('artifacts', 'sim'),
  workers: Math.min(4, availableParallelism()),
  renderOnly: null,
  quiet: false,
};

const VALUE_OPTIONS = {
  '--games': 'games',
  '--seed': 'seed',
  '--max-minutes': 'maxMinutes',
  '--decision-every': 'decisionEvery',
  '--builds': 'builds',
  '--bucket': 'bucketSeconds',
  '--difficulty': 'difficulty',
  '--cadence': 'cadence',
  '--bot': 'bot',
  '--bots': 'bots',
  '--difficulties': 'difficulties',
  '--out': 'out',
  '--workers': 'workers',
  '--render-only': 'renderOnly',
};

const FLAG_OF = Object.fromEntries(Object.entries(VALUE_OPTIONS).map(([flag, key]) => [key, flag]));
const TEXT_OPTIONS = new Set(['difficulty', 'cadence', 'bot', 'bots', 'difficulties', 'out', 'renderOnly']);
const COUNT_OPTIONS = ['games', 'maxMinutes', 'decisionEvery', 'builds', 'bucketSeconds', 'workers'];

// Liste d'identifiants passée en option (`--bots`, `--difficulties`) :
// découpée, validée puis dédoublonnée.
function parseIdList(value, valid, { flag, unknown }) {
  const ids = value.split(',').map((id) => id.trim()).filter(Boolean);
  if (!ids.length) throw new Error(`Option invalide : ${flag}`);
  for (const id of ids) {
    if (!valid.includes(id)) throw new Error(`${unknown} dans ${flag} : ${id}`);
  }
  return [...new Set(ids)];
}

function parseArgs(argv) {
  const options = { ...DEFAULTS };
  const provided = new Set();
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--quiet') { options.quiet = true; continue; }
    if (arg === '--help' || arg === '-h') {
      console.log(`Options : --quiet, ${Object.keys(VALUE_OPTIONS).join(', ')}`);
      console.log(`Cadences : ${Object.entries(CADENCES).map(([id, item]) => `${id} (${item.description})`).join(' ; ')}`);
      console.log(`--difficulties all enchaîne ${DIFFICULTIES.join(', ')} et écrit comparison.json.`);
      process.exit(0);
    }
    const key = VALUE_OPTIONS[arg];
    if (!key) throw new Error(`Option inconnue : ${arg}`);
    const value = argv[index + 1];
    if (value === undefined) throw new Error(`Option sans valeur : ${arg}`);
    options[key] = TEXT_OPTIONS.has(key) ? value : Number(value);
    provided.add(key);
    index += 1;
  }
  const cadence = CADENCES[options.cadence];
  if (!cadence) {
    throw new Error(`Cadence inconnue : ${options.cadence} (${Object.keys(CADENCES).join(', ')})`);
  }
  // Une option explicitement fournie garde toujours la priorité sur le preset.
  for (const [key, value] of Object.entries(cadence)) {
    if (!provided.has(key) && key in options) options[key] = value;
  }
  for (const key of COUNT_OPTIONS) {
    if (!Number.isInteger(options[key]) || options[key] <= 0) throw new Error(`Option invalide : ${FLAG_OF[key]}`);
  }
  if (!Number.isInteger(options.seed)) throw new Error(`Option invalide : ${FLAG_OF.seed}`);
  if (!DIFFICULTIES.includes(options.difficulty)) {
    throw new Error(`Difficulté inconnue : ${options.difficulty} (${DIFFICULTIES.join(', ')})`);
  }
  if (!BOT_PROFILES[options.bot]) {
    throw new Error(`Profil inconnu : ${options.bot} (${Object.keys(BOT_PROFILES).join(', ')})`);
  }
  if (options.bots) {
    options.bots = parseIdList(options.bots, Object.keys(BOT_PROFILES), { flag: '--bots', unknown: 'Profil inconnu' });
  }
  // `--difficulties all` enchaîne les trois difficultés dans l'ordre du jeu ;
  // chaque série garde ses sorties complètes dans son propre sous-dossier.
  if (options.difficulties) {
    options.difficulties = options.difficulties.trim().toLowerCase() === 'all'
      ? [...DIFFICULTIES]
      : parseIdList(options.difficulties, DIFFICULTIES, { flag: '--difficulties', unknown: 'Difficulté inconnue' });
    if (options.bots) throw new Error(`--bots et --difficulties ne se combinent pas`);
  }
  return options;
}

// `state.js` utilise Math.random pour les identifiants et Date.now pour les
// messages : on les rend déterministes pour qu'une graine rejoue la même partie.
function installDeterminism(seed) {
  const random = mulberry32(seed >>> 0);
  Math.random = random;
  let clock = 1_700_000_000_000;
  Date.now = () => { clock += 1; return clock; };
}

function quantile(sorted, ratio) {
  if (!sorted.length) return null;
  if (sorted.length === 1) return sorted[0];
  const position = (sorted.length - 1) * ratio;
  const low = Math.floor(position);
  const high = Math.ceil(position);
  if (low === high) return sorted[low];
  return sorted[low] + (sorted[high] - sorted[low]) * (position - low);
}

function summarize(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return {
    count: sorted.length,
    min: sorted[0],
    p10: quantile(sorted, 0.1),
    p50: quantile(sorted, 0.5),
    p90: quantile(sorted, 0.9),
    max: sorted[sorted.length - 1],
    mean: sorted.reduce((sum, value) => sum + value, 0) / sorted.length,
  };
}

function shareMatching(values, predicate) {
  if (!values.length) return null;
  return values.filter(predicate).length / values.length;
}

// Durée de campagne en heures de jeu, avec la cible de la bible. La conversion
// est volontairement directe : une seconde simulée = une seconde de jeu au
// repos, sans supposer de pauses de lecture ou de menus non simulés.
function campaignEstimate(aggregate) {
  const hours = aggregate.totals.seconds.map((minutes) => minutes / 60);
  const stats = summarize(hours);
  if (!stats) return null;
  const bible = { minHours: 4, maxHours: 8 };
  return {
    unit: 'heures',
    bible,
    min: stats.min,
    p10: stats.p10,
    p50: stats.p50,
    p90: stats.p90,
    max: stats.max,
    mean: stats.mean,
    basis: '1 seconde simulée = 1 seconde de jeu au repos, hors pauses de lecture et de menus',
    shareWithinBible: shareMatching(hours, (value) => value >= bible.minHours && value <= bible.maxHours),
    completionShare: aggregate.games ? aggregate.completed / aggregate.games : 0,
    verdict: stats.p50 < bible.minHours
      ? 'sous la cible'
      : stats.p50 > bible.maxHours
        ? 'au-delà de la cible'
        : 'dans la cible',
  };
}

// Compteurs et listes par identifiant (bâtiment, événement, expédition).
function addCount(map, key, amount = 1) {
  map.set(key, (map.get(key) || 0) + amount);
}

function pushValue(map, key, value) {
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(value);
}

function mergeCountMap(target, source) {
  for (const [key, value] of source) addCount(target, key, value);
}

function mergeArrayMap(target, source) {
  for (const [key, values] of source) {
    if (!target.has(key)) target.set(key, []);
    target.get(key).push(...values);
  }
}

function mergeChoiceMap(target, source) {
  for (const [key, values] of source) {
    if (!target.has(key)) target.set(key, new Array(values.length).fill(0));
    const merged = target.get(key);
    values.forEach((value, index) => { merged[index] = (merged[index] || 0) + value; });
  }
}

// ---------------------------------------------------------------------------
// Politique du joueur automatique
// ---------------------------------------------------------------------------

// Plusieurs politiques de construction, pour distinguer un défaut de rythme
// structurel d'un artefact d'un seul build. Les plafonds évitent qu'un profil
// répète indéfiniment le bâtiment le moins cher et rendent les compositions
// finales réellement différentes.
const BOT_PROFILES = {
  equilibre: {
    name: 'Équilibre',
    description: 'logement, vivres, essence et défense, puis prospérité',
    buildOrder: [
      'watchtower', 'farm', 'home', 'well', 'lumberCamp', 'quarry', 'palisade',
      'market', 'harbor', 'reservoir', 'healer', 'workshop', 'ballista', 'skyDock',
      'academy', 'temple', 'greatMarket', 'stoneWall', 'aerie', 'worldRoot',
      'citadel', 'grandSanctuary', 'stormCannon', 'worldGate',
    ],
    defense: ['watchtower', 'palisade', 'harbor', 'ballista', 'skyDock', 'aerie'],
    defenseFloor: (tier) => 8 + tier * 12,
    expeditionFood: 55,
    caps: null,
  },
  defensif: {
    name: 'Défensif',
    description: 'tours, palissades et murailles avant l’économie, seuil de défense relevé',
    buildOrder: [
      'watchtower', 'palisade', 'stoneWall', 'ballista', 'harbor', 'skyDock', 'aerie',
      'stormCannon', 'farm', 'home', 'well', 'lumberCamp', 'quarry', 'market',
      'workshop', 'reservoir', 'healer', 'academy', 'temple', 'greatMarket',
      'worldRoot', 'citadel', 'grandSanctuary', 'worldGate',
    ],
    defense: ['watchtower', 'palisade', 'stoneWall', 'ballista', 'harbor', 'skyDock', 'aerie', 'stormCannon'],
    defenseFloor: (tier) => 30 + tier * 20,
    expeditionFood: 55,
    caps: {
      watchtower: 10, palisade: 8, stoneWall: 5, ballista: 6, harbor: 2, skyDock: 2,
      aerie: 2, stormCannon: 1, farm: 10, home: 8, well: 2, lumberCamp: 3,
      quarry: 3, market: 2, workshop: 1, reservoir: 2, healer: 1, academy: 1,
      temple: 2, greatMarket: 1, worldRoot: 1, citadel: 1, grandSanctuary: 1, worldGate: 1,
    },
  },
  pacifique: {
    name: 'Pacifique',
    description: 'économie, spiritualité et expéditions, sans bâtiment militaire',
    buildOrder: [
      'farm', 'home', 'well', 'lumberCamp', 'quarry', 'market', 'reservoir', 'healer',
      'academy', 'temple', 'greatMarket', 'worldRoot', 'grandSanctuary', 'worldGate',
    ],
    defense: [],
    defenseFloor: () => 0,
    expeditionFood: 45,
    caps: {
      farm: 12, home: 10, well: 3, lumberCamp: 4, quarry: 4, market: 3, reservoir: 2,
      healer: 2, academy: 2, temple: 3, greatMarket: 2, worldRoot: 2,
      grandSanctuary: 1, worldGate: 1,
    },
  },
  explorateur: {
    name: 'Explorateur',
    description: 'ports, aérodromes et académies d’abord, expéditions plus agressives',
    buildOrder: [
      'harbor', 'skyDock', 'academy', 'workshop', 'market', 'farm', 'home', 'well',
      'lumberCamp', 'quarry', 'reservoir', 'healer', 'watchtower', 'palisade',
      'ballista', 'temple', 'greatMarket', 'worldRoot', 'citadel', 'grandSanctuary', 'worldGate',
    ],
    defense: ['watchtower', 'palisade', 'ballista', 'harbor', 'skyDock'],
    defenseFloor: (tier) => 6 + tier * 10,
    expeditionFood: 35,
    caps: {
      harbor: 2, skyDock: 2, academy: 2, workshop: 2, market: 2, farm: 10, home: 10,
      well: 2, lumberCamp: 3, quarry: 3, reservoir: 2, healer: 1, watchtower: 4,
      palisade: 4, ballista: 2, temple: 2, greatMarket: 2, worldRoot: 1,
      citadel: 1, grandSanctuary: 1, worldGate: 1,
    },
  },
  monuments: {
    name: 'Monuments',
    description: 'peu de bâtiments répétés, priorité aux monuments à forte prospérité',
    buildOrder: [
      'temple', 'greatMarket', 'worldRoot', 'citadel', 'grandSanctuary', 'worldGate',
      'farm', 'home', 'well', 'lumberCamp', 'quarry', 'market', 'workshop',
      'academy', 'reservoir', 'healer', 'watchtower', 'palisade',
    ],
    defense: ['watchtower', 'palisade'],
    defenseFloor: (tier) => 6 + tier * 10,
    expeditionFood: 55,
    caps: {
      farm: 8, home: 8, well: 2, lumberCamp: 2, quarry: 2, market: 1, workshop: 1,
      academy: 1, reservoir: 1, healer: 1, watchtower: 3, palisade: 3,
      temple: 2, greatMarket: 2, worldRoot: 2, citadel: 1, grandSanctuary: 1, worldGate: 1,
    },
  },
};

for (const profile of Object.values(BOT_PROFILES)) {
  profile.buildOrder = profile.buildOrder.filter((id) => BUILDINGS[id]);
  profile.defense = profile.defense.filter((id) => BUILDINGS[id]);
}

// Cases libres et éveillées, dans l'ordre de balayage : un seul scan par
// décision suffit, les placements suivants retirent leur case de la liste.
function freeTiles(state) {
  const { start, end } = activeBounds(state);
  const tiles = [];
  for (let y = start; y <= end; y += 1) {
    for (let x = start; x <= end; x += 1) {
      const tile = getTile(state, x, y);
      if (tile && !tile.building && isTileActive(state, x, y)) tiles.push(tile);
    }
  }
  return tiles;
}

function findSpot(free, buildingId) {
  const { allowed } = BUILDINGS[buildingId];
  const preferred = PREFERRED_TERRAIN[buildingId];
  if (preferred && allowed.includes(preferred)) {
    const match = free.find((tile) => tile.terrain === preferred);
    if (match) return match;
  }
  return free.find((tile) => allowed.includes(tile.terrain)) || null;
}

// Renvoie la liste des bâtiments que le bot veut poser maintenant, du plus
// urgent au moins urgent. Les doublons sont éliminés en gardant la priorité.
function desiredBuildings(state, economy, profile) {
  const urgent = [];
  const nextTier = TIERS[Math.min(state.tier + 1, MAX_TIER)];
  if (economy.housing <= state.population + 1) urgent.push('home');
  if (economy.net.food < 0.5) urgent.push('farm');
  if (economy.net.wood < 0.25) urgent.push('lumberCamp');
  if (economy.net.stone < 0.25) urgent.push('quarry');
  if (state.resources.spirit < nextTier.spiritRequired * 0.75) urgent.push('well', 'temple');
  if (profile.defenseFloor(state.tier) > 0 && economy.defense < profile.defenseFloor(state.tier)) {
    urgent.push(...profile.defense);
  }
  if (state.satiety < 55) urgent.push('farm');
  // Les plafonds par type empêchent un profil de répéter le bâtiment le moins
  // cher et rendent les compositions finales comparables.
  const withinCaps = (id) => !profile.caps || countBuildings(state, id) < (profile.caps[id] ?? Infinity);
  return [...new Set([...urgent, ...profile.buildOrder])].filter(withinCaps);
}

function tryBuild(state, economy, ctx) {
  const free = freeTiles(state);
  let placed = 0;
  for (const buildingId of desiredBuildings(state, economy, ctx.profile)) {
    if (placed >= ctx.buildsPerDecision) break;
    // Le coût monte avec le nombre de bâtiments déjà posés : on vérifie le
    // coût réel avant de chercher une case.
    if (!canAfford(state, buildingCostAt(state, buildingId))) continue;
    const spot = findSpot(free, buildingId);
    if (!spot) continue;
    if (!placeBuilding(state, buildingId, spot.x, spot.y).ok) continue;
    free.splice(free.indexOf(spot), 1);
    placed += 1;
    ctx.buildingsPlaced += 1;
    addCount(ctx.buildingPlaced, buildingId);
  }
}

function repairDamaged(state) {
  let repairs = 0;
  for (const tile of state.tiles) {
    if (repairs >= 2) break;
    if (!tile.building || tile.building.hp > 70) continue;
    if (repairBuilding(state, tile.x, tile.y).ok) repairs += 1;
  }
}

function resolvePendingEvent(state, ctx) {
  const { event } = state;
  const chosen = event.choices.findIndex((choice) => !choice.cost || canAfford(state, choice.cost));
  if (chosen < 0) {
    // Aucune réponse payable : le jeu reste en pause (`resolveEvent` seul
    // remet `paused` à false), donc c'est un vrai blocage de la partie.
    ctx.blockedBy = `événement ${event.id}`;
    return false;
  }
  resolveEvent(state, chosen);
  ctx.eventsResolved += 1;
  addCount(ctx.eventCounts, event.id);
  if (!ctx.eventChoices.has(event.id)) ctx.eventChoices.set(event.id, new Array(event.choices.length).fill(0));
  ctx.eventChoices.get(event.id)[chosen] += 1;
  return true;
}

// Prérequis manquants au moment d'une décision, crises comprises. Sert à
// attribuer le temps d'un âge au prérequis qui retarde réellement la montée.
function evolutionBlockers(state) {
  if (state.tier >= MAX_TIER) return [];
  if (state.event) return ['event'];
  if (state.pendingRaid || state.combat) return ['raid'];
  return evolutionShortfalls(state).map((item) => item.key);
}

function decide(state, ctx) {
  if (state.event) return resolvePendingEvent(state, ctx);
  if (state.combat) {
    if (state.combat.outcome) closeCombat(state);
    return true;
  }

  for (const questId of state.completedQuests) {
    if (!state.claimedQuests.includes(questId)) claimQuest(state, questId);
  }

  if (canEvolve(state).ok) evolve(state);

  // Le Grand Tour : le bot découvre chaque région, puis reprend la route un jour sur dix.
  if (process.env.SAIL !== '0' && (state.voyage.known.length < 6 || state.day % 10 === 0) && state.resources.food > 120) {
    setCourse(state, neighbours(state.voyage.region)[0].id);
  }

  if (state.satiety < 70 && state.resources.food > 60) feedTurtle(state);

  if (state.resources.food > ctx.profile.expeditionFood) {
    const slots = 2 + (countBuildings(state, 'academy') > 0 ? 1 : 0);
    const foodFloor = Math.max(12, Math.min(40, ctx.profile.expeditionFood - 12));
    for (const expedition of EXPEDITIONS) {
      if (state.expeditions.length >= slots) break;
      if (state.resources.food < foodFloor) break;
      if (!expeditionAvailable(state, expedition)) continue;
      const launched = startExpedition(state, expedition.id);
      if (launched.ok) addCount(ctx.expeditionStarted, expedition.id);
    }
  }

  const economy = getEconomy(state);
  tryBuild(state, economy, ctx);
  repairDamaged(state);
  return true;
}

// ---------------------------------------------------------------------------
// Une partie
// ---------------------------------------------------------------------------

function runGame(gameIndex, options) {
  const seed = (options.seed + gameIndex * 7919) >>> 0;
  // Une graine par partie : même résultat quel que soit l'ordre des parties ou
  // le nombre de workers.
  installDeterminism(seed);
  const state = createGame({ seed, difficulty: options.difficulty });
  const ctx = {
    profile: BOT_PROFILES[options.bot] || BOT_PROFILES.equilibre,
    buildingsPlaced: 0,
    buildingPlaced: new Map(),
    eventsResolved: 0,
    eventCounts: new Map(),
    eventChoices: new Map(),
    expeditionStarted: new Map(),
    expeditionCompleted: new Map(),
    blockedBy: null,
    buildsPerDecision: options.builds,
  };
  // Le foyer fondateur compte comme un bâtiment posé.
  for (const tile of state.tiles) {
    if (tile.building) addCount(ctx.buildingPlaced, tile.building.id);
  }
  // Les expéditions terminées disparaissent de `state.expeditions` : on compare
  // la liste à chaque décision (toutes les 6 s au plus) pour les attribuer.
  let trackedExpeditions = new Map();
  const iterations = options.maxMinutes * 60;
  const raidsByAge = new Array(TIERS.length).fill(0);
  const timeByAge = new Array(TIERS.length).fill(0);
  const prosperityAtUp = new Array(TIERS.length).fill(null);
  const raidsAtUp = new Array(TIERS.length).fill(0);
  const waitByAge = TIERS.map(() => ({}));
  const samples = [];
  let raidsSeen = 0;
  let lastTier = state.tier;
  let ageStart = 0;
  let lastBlockCheck = 0;
  let nextSample = 0;

  for (let iteration = 0; iteration < iterations; iteration += 1) {
    if (iteration % options.decisionEvery === 0) {
      // Attribue l'intervalle écoulé depuis la décision précédente à chaque
      // prérequis encore manquant : les parts peuvent donc se cumuler.
      const now = state.totalSeconds;
      const blockers = evolutionBlockers(state);
      if (blockers.length) {
        const seconds = Math.max(0, now - lastBlockCheck);
        for (const key of blockers) waitByAge[state.tier][key] = (waitByAge[state.tier][key] || 0) + seconds;
      }
      lastBlockCheck = now;
      if (!decide(state, ctx)) break;
    }
    simulateSecond(state, 1);

    if (iteration % options.decisionEvery === 0) {
      const running = new Map(state.expeditions.map((expedition) => [expedition.id, expedition.dataId]));
      for (const [id, dataId] of trackedExpeditions) {
        if (!running.has(id)) addCount(ctx.expeditionCompleted, dataId);
      }
      trackedExpeditions = running;
    }

    const raids = state.stats.raidsWon + state.stats.raidsLost;
    if (raids > raidsSeen) {
      raidsByAge[state.tier] += raids - raidsSeen;
      raidsSeen = raids;
    }

    if (state.tier !== lastTier) {
      timeByAge[lastTier] = state.totalSeconds - ageStart;
      prosperityAtUp[lastTier] = state.prosperity;
      raidsAtUp[lastTier] = raidsSeen;
      lastTier = state.tier;
      ageStart = state.totalSeconds;
      lastBlockCheck = state.totalSeconds;
    }

    // Une seule mesure par tranche : la première fois qu'on la franchit.
    if (state.totalSeconds >= nextSample) {
      const bucket = Math.floor(state.totalSeconds / options.bucketSeconds) * options.bucketSeconds;
      const economy = getEconomy(state);
      const stock = RESOURCES.reduce((sum, resource) => sum + (state.resources[resource] || 0), 0);
      samples.push({
        bucket,
        tier: state.tier,
        prosperity: state.prosperity,
        population: state.population,
        housing: economy.housing,
        workerEfficiency: economy.workerEfficiency,
        stock,
        raids: raidsSeen,
      });
      nextSample += options.bucketSeconds;
    }

    if (state.tier >= MAX_TIER) break;
  }

  timeByAge[lastTier] = state.totalSeconds - ageStart;
  // La simulation s'arrête en pause si un événement est encore ouvert (le bot
  // n'a pas eu de décision avant le plafond) : c'est un blocage à signaler.
  if (state.event && !ctx.blockedBy) ctx.blockedBy = `événement ${state.event.id}`;

  // Une expédition peut se terminer sur la dernière seconde simulée.
  for (const [id, dataId] of trackedExpeditions) {
    if (!state.expeditions.some((expedition) => expedition.id === id)) addCount(ctx.expeditionCompleted, dataId);
  }

  const finalTier = state.tier;
  const finalEconomy = getEconomy(state);
  const finalCounts = {};
  for (const tile of state.tiles) {
    if (tile.building) finalCounts[tile.building.id] = (finalCounts[tile.building.id] || 0) + 1;
  }
  const lostCounts = {};
  for (const [id, count] of ctx.buildingPlaced) {
    const lost = count - (finalCounts[id] || 0);
    if (lost > 0) lostCounts[id] = lost;
  }
  const builtTiles = Object.values(finalCounts).reduce((sum, count) => sum + count, 0);
  const activeTiles = awakeTiles(state).length;
  const stock = {};
  let stockTotal = 0;
  for (const resource of RESOURCES) {
    stock[resource] = state.resources[resource] || 0;
    stockTotal += stock[resource];
  }
  const lastSample = samples[samples.length - 1];
  const previousSample = samples.length > 1 ? samples[samples.length - 2] : null;
  const accumulationPerMinute = lastSample && previousSample && lastSample.bucket > previousSample.bucket
    ? (lastSample.stock - previousSample.stock) / ((lastSample.bucket - previousSample.bucket) / 60)
    : null;
  return {
    completed: finalTier >= MAX_TIER,
    blockedBy: ctx.blockedBy,
    totalSeconds: state.totalSeconds,
    finalTier,
    samples,
    raidsByAge,
    timeByAge,
    prosperityAtUp,
    raidsAtUp,
    waitByAge,
    prosperity: state.prosperity,
    population: state.population,
    raidsWon: state.stats.raidsWon,
    raidsLost: state.stats.raidsLost,
    buildingsPlaced: ctx.buildingsPlaced,
    buildingsLost: state.stats.buildingsLost,
    expeditions: state.stats.expeditionsCompleted,
    eventsResolved: ctx.eventsResolved,
    buildings: {
      placed: Object.fromEntries(ctx.buildingPlaced),
      lost: lostCounts,
      final: finalCounts,
      builtShare: activeTiles ? builtTiles / activeTiles : 0,
    },
    housing: {
      population: state.population,
      capacity: finalEconomy.housing,
      fill: finalEconomy.housing > 0 ? state.population / finalEconomy.housing : 0,
    },
    workforce: {
      required: finalEconomy.workersRequired,
      available: finalEconomy.availableWorkers,
      efficiency: finalEconomy.workerEfficiency,
    },
    stock,
    stockTotal,
    accumulationPerMinute,
    events: Object.fromEntries(ctx.eventCounts),
    eventChoices: Object.fromEntries(ctx.eventChoices),
    expeditionCoverage: { started: Object.fromEntries(ctx.expeditionStarted), completed: Object.fromEntries(ctx.expeditionCompleted) },
  };
}

// ---------------------------------------------------------------------------
// Agrégation
// ---------------------------------------------------------------------------

function createAggregate() {
  return {
    games: 0,
    completed: 0,
    blocked: new Map(),
    durations: TIERS.map(() => []),
    prosperityAtUp: TIERS.map(() => []),
    raidsAtUp: TIERS.map(() => []),
    raidsByAge: TIERS.map(() => []),
    timeByAge: TIERS.map(() => []),
    waitByAge: TIERS.map(() => ({})),
    reached: TIERS.map(() => 0),
    samples: new Map(),
    buildingPlaced: new Map(),
    buildingLost: new Map(),
    buildingFinal: new Map(),
    buildingGames: new Map(),
    eventCounts: new Map(),
    eventGames: new Map(),
    eventChoices: new Map(),
    expeditionStarted: new Map(),
    expeditionCompleted: new Map(),
    expeditionGamesStarted: new Map(),
    expeditionGamesCompleted: new Map(),
    finals: {
      housingFill: [],
      housingPopulation: [],
      housingCapacity: [],
      workersRequired: [],
      workersAvailable: [],
      workerEfficiency: [],
      builtShare: [],
      stockTotal: [],
      accumulation: [],
      stock: Object.fromEntries(RESOURCES.map((resource) => [resource, []])),
    },
    totals: {
      seconds: [],
      prosperity: [],
      population: [],
      raidsWon: [],
      raidsLost: [],
      buildingsLost: [],
      buildingsPlaced: [],
      expeditions: [],
      events: [],
    },
  };
}

function bucketSamples(map, samples) {
  for (const sample of samples) {
    if (!map.has(sample.bucket)) {
      map.set(sample.bucket, {
        prosperity: [], raids: [], population: [], housing: [], workerEfficiency: [], stock: [], tier: [],
      });
    }
    const entry = map.get(sample.bucket);
    entry.prosperity.push(sample.prosperity);
    entry.raids.push(sample.raids);
    entry.population.push(sample.population);
    entry.housing.push(sample.housing);
    entry.workerEfficiency.push(sample.workerEfficiency);
    entry.stock.push(sample.stock);
    entry.tier.push(sample.tier);
  }
}

function accumulate(aggregate, game) {
  aggregate.games += 1;
  if (game.completed) aggregate.completed += 1;
  if (game.blockedBy) aggregate.blocked.set(game.blockedBy, (aggregate.blocked.get(game.blockedBy) || 0) + 1);

  for (let tier = 0; tier <= game.finalTier; tier += 1) {
    aggregate.reached[tier] += 1;
    aggregate.raidsByAge[tier].push(game.raidsByAge[tier]);
    aggregate.timeByAge[tier].push(game.timeByAge[tier]);
    // Un âge quitté fournit sa durée ; le dernier est interrompu par la fin de
    // partie ou le plafond de temps, il n'a pas de palier suivant.
    if (tier < game.finalTier) {
      aggregate.durations[tier].push(game.timeByAge[tier]);
      aggregate.prosperityAtUp[tier].push(game.prosperityAtUp[tier]);
      aggregate.raidsAtUp[tier].push(game.raidsAtUp[tier]);
    }
  }
  for (let tier = 0; tier < TIERS.length; tier += 1) {
    for (const [reason, seconds] of Object.entries(game.waitByAge[tier])) {
      aggregate.waitByAge[tier][reason] = (aggregate.waitByAge[tier][reason] || 0) + seconds;
    }
  }
  bucketSamples(aggregate.samples, game.samples);

  for (const [id, count] of Object.entries(game.buildings.placed)) {
    addCount(aggregate.buildingPlaced, id, count);
    addCount(aggregate.buildingGames, id);
  }
  for (const [id, count] of Object.entries(game.buildings.lost)) addCount(aggregate.buildingLost, id, count);
  for (const id of Object.keys(BUILDINGS)) pushValue(aggregate.buildingFinal, id, game.buildings.final[id] || 0);
  for (const [id, count] of Object.entries(game.events)) {
    addCount(aggregate.eventCounts, id, count);
    addCount(aggregate.eventGames, id);
  }
  for (const [id, counts] of Object.entries(game.eventChoices)) {
    if (!aggregate.eventChoices.has(id)) aggregate.eventChoices.set(id, new Array(counts.length).fill(0));
    const merged = aggregate.eventChoices.get(id);
    counts.forEach((value, index) => { merged[index] = (merged[index] || 0) + value; });
  }
  for (const [id, count] of Object.entries(game.expeditionCoverage.started)) {
    addCount(aggregate.expeditionStarted, id, count);
    addCount(aggregate.expeditionGamesStarted, id);
  }
  for (const [id, count] of Object.entries(game.expeditionCoverage.completed)) {
    addCount(aggregate.expeditionCompleted, id, count);
    addCount(aggregate.expeditionGamesCompleted, id);
  }
  aggregate.finals.housingFill.push(game.housing.fill);
  aggregate.finals.housingPopulation.push(game.housing.population);
  aggregate.finals.housingCapacity.push(game.housing.capacity);
  aggregate.finals.workersRequired.push(game.workforce.required);
  aggregate.finals.workersAvailable.push(game.workforce.available);
  aggregate.finals.workerEfficiency.push(game.workforce.efficiency);
  aggregate.finals.builtShare.push(game.buildings.builtShare);
  aggregate.finals.stockTotal.push(game.stockTotal);
  for (const resource of RESOURCES) aggregate.finals.stock[resource].push(game.stock[resource]);
  if (Number.isFinite(game.accumulationPerMinute)) aggregate.finals.accumulation.push(game.accumulationPerMinute);

  aggregate.totals.seconds.push(game.totalSeconds / 60);
  aggregate.totals.prosperity.push(game.prosperity);
  aggregate.totals.population.push(game.population);
  aggregate.totals.raidsWon.push(game.raidsWon);
  aggregate.totals.raidsLost.push(game.raidsLost);
  aggregate.totals.buildingsLost.push(game.buildingsLost);
  aggregate.totals.buildingsPlaced.push(game.buildingsPlaced);
  aggregate.totals.expeditions.push(game.expeditions);
  aggregate.totals.events.push(game.eventsResolved);
}

function buildCoverage(aggregate) {
  const games = aggregate.games || 1;
  const buildingRows = Object.entries(BUILDINGS).map(([id, data]) => ({
    id,
    name: data.name,
    placed: aggregate.buildingPlaced.get(id) || 0,
    lost: aggregate.buildingLost.get(id) || 0,
    games: aggregate.buildingGames.get(id) || 0,
    gamesShare: (aggregate.buildingGames.get(id) || 0) / games,
    final: summarize(aggregate.buildingFinal.get(id) || []),
  }));

  // Occupation dans le temps : un échantillon par partie et par tranche.
  let housingSamples = 0;
  let atCap = 0;
  let workerSamples = 0;
  let atFloor = 0;
  for (const entry of aggregate.samples.values()) {
    for (let index = 0; index < entry.population.length; index += 1) {
      const capacity = entry.housing[index];
      if (!capacity) continue;
      housingSamples += 1;
      if (entry.population[index] / capacity >= 0.95) atCap += 1;
    }
    for (const efficiency of entry.workerEfficiency) {
      workerSamples += 1;
      if (efficiency <= 0.281) atFloor += 1;
    }
  }

  const eventRows = RANDOM_EVENTS.map((event) => ({
    id: event.id,
    title: event.title,
    resolved: aggregate.eventCounts.get(event.id) || 0,
    games: aggregate.eventGames.get(event.id) || 0,
    gamesShare: (aggregate.eventGames.get(event.id) || 0) / games,
    choices: event.choices.map((choice, index) => ({
      label: choice.label,
      count: (aggregate.eventChoices.get(event.id) || [])[index] || 0,
    })),
  }));

  const expeditionRows = EXPEDITIONS.map((expedition) => {
    const started = aggregate.expeditionStarted.get(expedition.id) || 0;
    const completed = aggregate.expeditionCompleted.get(expedition.id) || 0;
    return {
      id: expedition.id,
      name: expedition.name,
      started,
      completed,
      gamesStarted: aggregate.expeditionGamesStarted.get(expedition.id) || 0,
      gamesCompleted: aggregate.expeditionGamesCompleted.get(expedition.id) || 0,
      completionRate: started > 0 ? completed / started : null,
    };
  });

  return {
    buildings: {
      count: buildingRows.length,
      builtShare: summarize(aggregate.finals.builtShare),
      neverPlaced: buildingRows.filter((row) => row.placed === 0).map((row) => ({ id: row.id, name: row.name })),
      rows: buildingRows,
    },
    housing: {
      fill: summarize(aggregate.finals.housingFill),
      population: summarize(aggregate.finals.housingPopulation),
      capacity: summarize(aggregate.finals.housingCapacity),
      saturatedGamesShare: shareMatching(aggregate.finals.housingFill, (value) => value >= 0.95),
      timeAtCapShare: housingSamples ? atCap / housingSamples : null,
      samples: housingSamples,
    },
    workforce: {
      required: summarize(aggregate.finals.workersRequired),
      available: summarize(aggregate.finals.workersAvailable),
      efficiency: summarize(aggregate.finals.workerEfficiency),
      timeAtFloorShare: workerSamples ? atFloor / workerSamples : null,
      samples: workerSamples,
    },
    resources: {
      note: 'Aucun plafond de stockage : le gaspillage mesuré est le stock final non dépensé et son accumulation en fin de partie.',
      final: Object.fromEntries(RESOURCES.map((resource) => [resource, summarize(aggregate.finals.stock[resource])])),
      total: summarize(aggregate.finals.stockTotal),
      accumulationPerMinute: summarize(aggregate.finals.accumulation),
      accumulatingGamesShare: shareMatching(aggregate.finals.accumulation, (value) => value > 0),
    },
    events: {
      total: eventRows.length,
      seen: eventRows.filter((row) => row.resolved > 0).length,
      rows: eventRows,
    },
    expeditions: {
      total: expeditionRows.length,
      started: expeditionRows.filter((row) => row.started > 0).length,
      completed: expeditionRows.filter((row) => row.completed > 0).length,
      rows: expeditionRows,
    },
  };
}

// Temps d'âge passé avec chaque prérequis manquant, en part du temps total de
// l'âge (les parts se cumulent quand plusieurs prérequis manquent ensemble).
function buildBlocking(wait, times) {
  const total = times.reduce((sum, value) => sum + value, 0);
  if (!total) return [];
  return Object.entries(wait)
    .map(([reason, seconds]) => ({ reason, seconds, share: seconds / total }))
    .sort((a, b) => b.share - a.share);
}

function buildReport(aggregate, options) {
  const ages = TIERS.map((tier, index) => {
    const durations = aggregate.durations[index];
    const time = aggregate.timeByAge[index];
    const raids = aggregate.raidsByAge[index];
    const totalHours = time.reduce((sum, value) => sum + value, 0) / 3600;
    const totalRaids = raids.reduce((sum, value) => sum + value, 0);
    // Seuil réellement franchi en quittant cet âge : celui de l’âge suivant.
    const nextRequirement = TIERS[index + 1]?.prosperityRequired ?? null;
    return {
      tier: index,
      id: tier.id,
      name: tier.name,
      requirement: tier.prosperityRequired,
      nextRequirement,
      reached: aggregate.reached[index],
      reachedShare: aggregate.games ? aggregate.reached[index] / aggregate.games : 0,
      minutes: summarize(durations.map((value) => value / 60)),
      prosperityAtUp: summarize(aggregate.prosperityAtUp[index]),
      raidsAtUp: summarize(aggregate.raidsAtUp[index]),
      raidsPerHour: totalHours > 0 ? totalRaids / totalHours : null,
      meanHours: time.length ? time.reduce((sum, value) => sum + value, 0) / time.length / 3600 : null,
      // Combien de prospérité le bot avait en trop au moment de monter : au-delà
      // de 2,5×, le palier est franchi d'un coup plutôt que joué. Le seuil de
      // référence est celui de l’âge suivant, seule condition réellement exigée
      // pour quitter l’âge courant.
      overShoot: nextRequirement && aggregate.prosperityAtUp[index].length
        ? summarize(aggregate.prosperityAtUp[index]).p50 / nextRequirement
        : null,
      blocking: buildBlocking(aggregate.waitByAge[index], time),
    };
  });

  const buckets = [...aggregate.samples.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([second, entry]) => {
      const fills = entry.population.map((population, index) => {
        const capacity = entry.housing[index];
        return capacity > 0 ? population / capacity : 0;
      });
      return {
        minute: second / 60,
        prosperity: summarize(entry.prosperity),
        raids: summarize(entry.raids),
        population: summarize(entry.population),
        housingFill: summarize(fills),
        workerEfficiency: summarize(entry.workerEfficiency),
        stock: summarize(entry.stock),
        tier: summarize(entry.tier),
        games: entry.prosperity.length,
      };
    });

  const durations = ages.map((age) => age.minutes?.p50).filter((value) => Number.isFinite(value));
  const globalMedian = durations.length ? summarize(durations).p50 : null;
  const flags = [];

  for (const age of ages) {
    if (age.reachedShare < 1) {
      flags.push({ kind: 'jamais atteint', tier: age.tier, detail: `${Math.round((1 - age.reachedShare) * 100)} % des parties n'atteignent pas ${age.name}` });
    }
    // Le dernier âge n'a pas de palier suivant : pas de durée à mesurer.
    if (!age.minutes) continue;
    if (globalMedian && age.minutes.p50 > globalMedian * 2) {
      flags.push({ kind: 'traîne', tier: age.tier, detail: `${age.name} : ${age.minutes.p50.toFixed(1)} min de médiane, ${(age.minutes.p50 / globalMedian).toFixed(1)}× la médiane des âges` });
    }
    if (age.minutes.p10 < 3) {
      flags.push({ kind: 's’emballe', tier: age.tier, detail: `${age.name} : 10 % des parties passent en moins de ${age.minutes.p10.toFixed(1)} min` });
    }
    if (age.overShoot && age.overShoot > 2.5) {
      flags.push({ kind: 'palier sauté', tier: age.tier, detail: `${age.name} : montée à ${Math.round(age.prosperityAtUp.p50)} de prospérité pour ${age.nextRequirement} requis (${age.overShoot.toFixed(1)}×)` });
    }
    if (age.raidsPerHour) {
      const others = ages.filter((item) => item.tier !== age.tier && item.raidsPerHour).map((item) => item.raidsPerHour);
      const baseline = others.length ? summarize(others).p50 : null;
      if (baseline && age.raidsPerHour > baseline * 3) {
        flags.push({ kind: 'raids', tier: age.tier, detail: `${age.name} : ${age.raidsPerHour.toFixed(2)} raids/h, ${(age.raidsPerHour / baseline).toFixed(1)}× les autres âges` });
      }
    }
  }

  const blocked = [...aggregate.blocked.entries()].map(([reason, count]) => ({ reason, count }));

  return {
    meta: {
      games: options.games,
      seed: options.seed,
      difficulty: options.difficulty,
      maxMinutes: options.maxMinutes,
      bucketSeconds: options.bucketSeconds,
      // Cadence et profil du joueur automatique : ce que mesurent les courbes.
      cadence: {
        id: options.cadence,
        label: CADENCES[options.cadence]?.label || options.cadence,
        description: CADENCES[options.cadence]?.description || 'cadence inconnue',
        decisionEverySeconds: options.decisionEvery,
        buildingsPerDecision: options.builds,
        maxMinutes: options.maxMinutes,
      },
      bot: {
        profile: options.bot,
        name: BOT_PROFILES[options.bot]?.name || options.bot,
        policy: BOT_PROFILES[options.bot]?.description || 'politique inconnue',
        decisionEverySeconds: options.decisionEvery,
        buildingsPerDecision: options.builds,
      },
      generatedAt: new Date().toISOString(),
    },
    completion: {
      completed: aggregate.completed,
      share: aggregate.games ? aggregate.completed / aggregate.games : 0,
      blocked,
      totals: Object.fromEntries(Object.entries(aggregate.totals).map(([key, values]) => [key, summarize(values)])),
    },
    campaign: campaignEstimate(aggregate),
    ages,
    buckets,
    coverage: buildCoverage(aggregate),
    flags,
  };
}

// ---------------------------------------------------------------------------
// Sorties
// ---------------------------------------------------------------------------

function percent(value, digits = 0) {
  if (!Number.isFinite(value)) return '—';
  return `${(value * 100).toFixed(digits)} %`;
}

function fixed(value, digits = 0) {
  if (!Number.isFinite(value)) return '—';
  return value.toFixed(digits);
}

function formatMinutes(minutes, digits = 1) {
  if (!minutes) return '—';
  const value = minutes.p50;
  const spread = minutes.p90 - minutes.p10;
  return `${value.toFixed(digits)} (${minutes.p10.toFixed(digits)}–${minutes.p90.toFixed(digits)}, ±${spread.toFixed(digits)})`;
}

// Taille de tranche lisible, quelle que soit l'option --bucket (en secondes).
function formatBucket(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '5 min';
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.round((seconds / 60) * 10) / 10;
  return `${minutes} min`;
}

// Un ancien summary.json peut ne pas avoir meta.bucketSeconds : on le déduit
// de l'écart entre deux tranches, sinon on retombe sur l'ancien libellé.
function bucketSecondsOf(report) {
  if (Number.isFinite(report.meta.bucketSeconds)) return report.meta.bucketSeconds;
  const buckets = report.buckets;
  if (buckets.length > 1) return Math.round((buckets[1].minute - buckets[0].minute) * 60);
  return 300;
}

function printReport(report) {
  const { completion, ages, buckets, flags } = report;
  const line = '─'.repeat(96);
  console.log(`\nSimulation headless — ${report.meta.games} parties, graine ${report.meta.seed}, difficulté ${report.meta.difficulty}, plafond ${report.meta.maxMinutes} min`);
  console.log(line);
  console.log(`Campagne terminée : ${completion.completed}/${report.meta.games} (${(completion.share * 100).toFixed(1)} %)`);
  const bot = report.meta.bot;
  if (bot) {
    const plural = bot.buildingsPerDecision > 1 ? 's' : '';
    const label = bot.name ? `Profil ${bot.name}` : 'Bot';
    console.log(`${label} : une décision toutes les ${bot.decisionEverySeconds} s, ${bot.buildingsPerDecision} bâtiment${plural} par décision — ${bot.policy}`);
  }
  if (report.meta.cadence) {
    console.log(`Cadence ${report.meta.cadence.label} : ${report.meta.cadence.description}.`);
  }
  if (report.campaign) {
    const campaign = report.campaign;
    console.log(`Campagne estimée : ${fixed(campaign.p50, 2)} h (p10–p90 ${fixed(campaign.p10, 2)}–${fixed(campaign.p90, 2)} h), ${percent(campaign.shareWithinBible)} des parties dans ${campaign.bible.minHours}–${campaign.bible.maxHours} h — ${campaign.verdict} (médiane).`);
  }
  const blocked = completion.blocked.reduce((sum, entry) => sum + entry.count, 0);
  if (blocked) console.log(`Parties bloquées : ${blocked} (${completion.blocked.map((entry) => `${entry.reason} ×${entry.count}`).join(', ')})`);
  console.log(line);
  console.log('Durée par âge (minutes de jeu : p50 et intervalle p10–p90)');
  console.log('  âge'.padEnd(26) + 'atteint'.padEnd(12) + 'durée'.padEnd(28) + 'prospérité (×requis)'.padEnd(26) + 'raids/h');
  for (const age of ages) {
    const reached = `${age.reached}/${report.meta.games}`;
    const duration = age.minutes ? formatMinutes(age.minutes) : '—';
    const prosperity = age.prosperityAtUp ? `${age.prosperityAtUp.p50.toFixed(0)}${age.overShoot ? ` (×${age.overShoot.toFixed(1)})` : ''}` : '—';
    const raids = age.raidsPerHour === null ? '—' : age.raidsPerHour.toFixed(2);
    console.log(`  ${age.tier} ${age.name}`.padEnd(26) + reached.padEnd(12) + duration.padEnd(28) + prosperity.padEnd(26) + raids);
  }
  const blockingAges = ages.filter((age) => age.blocking.length);
  if (blockingAges.length) {
    console.log('Prérequis manquants pendant l’âge (part cumulable du temps d’âge)');
    for (const age of blockingAges) {
      const items = age.blocking
        .filter((item) => item.share >= 0.02)
        .slice(0, 4)
        .map((item) => `${BLOCKER_LABELS[item.reason] || item.reason} ${Math.round(item.share * 100)} %`);
      console.log(`  ${age.tier} ${age.name}`.padEnd(26) + (items.join(', ') || 'aucun prérequis durable'));
    }
  }
  console.log(line);
  if (report.coverage) {
    const { housing, workforce, buildings, resources, events, expeditions } = report.coverage;
    console.log('Occupation, gaspillage et couverture');
    console.log(`  logement      : ${percent(housing.fill?.p50)} rempli (p10–p90 ${percent(housing.fill?.p10)}–${percent(housing.fill?.p90)}), saturé ≥ 95 % dans ${percent(housing.saturatedGamesShare)} des parties, ${percent(housing.timeAtCapShare)} du temps`);
    console.log(`  main-d'œuvre  : ${fixed(workforce.required?.p50)} postes requis pour ${fixed(workforce.available?.p50)} personnes actives, efficacité ${fixed(workforce.efficiency?.p50, 2)} (plancher 0,28 : ${percent(workforce.timeAtFloorShare)} du temps)`);
    const never = buildings.neverPlaced.map((row) => row.name);
    const busiest = [...buildings.rows].sort((a, b) => (b.final?.p50 || 0) - (a.final?.p50 || 0)).slice(0, 4);
    console.log(`  bâti          : ${percent(buildings.builtShare?.p50)} des cases actives occupées, ${buildings.rows.filter((row) => row.placed > 0).length}/${buildings.count} types posés${never.length ? `, jamais : ${never.join(', ')}` : ''}`);
    if (busiest.length) console.log(`                  les plus présents : ${busiest.map((row) => `${row.name} ${fixed(row.final?.p50)}`).join(', ')}`);
    const stock = resources.final;
    console.log(`  stock final   : ${fixed(resources.total?.p50)} au total (bois ${fixed(stock.wood?.p50)}, pierre ${fixed(stock.stone?.p50)}, vivres ${fixed(stock.food?.p50)}, essence ${fixed(stock.spirit?.p50)}, perles ${fixed(stock.pearls?.p50)}, mécanismes ${fixed(stock.parts?.p50)})`);
    const accumulation = resources.accumulationPerMinute?.p50;
    const accumulationText = Number.isFinite(accumulation) ? `${accumulation >= 0 ? '+' : ''}${fixed(accumulation)}` : '—';
    console.log(`  gaspillage    : ${accumulationText}/min sur la dernière tranche (${formatBucket(bucketSecondsOf(report))}) ; ${percent(resources.accumulatingGamesShare)} des parties accumulent encore (aucun plafond de stockage)`);
    const unseenEvents = events.rows.filter((row) => row.resolved === 0).map((row) => row.title);
    console.log(`  événements    : ${events.seen}/${events.total} rencontrés${unseenEvents.length ? ` ; jamais : ${unseenEvents.join(', ')}` : ''}`);
    const unlaunched = expeditions.rows.filter((row) => row.started === 0).map((row) => row.name);
    console.log(`  expéditions   : ${expeditions.started}/${expeditions.total} lancées, ${expeditions.completed}/${expeditions.total} terminées${unlaunched.length ? ` ; jamais lancées : ${unlaunched.join(', ')}` : ''}`);
    console.log(line);
  }
  console.log(`Courbes (médiane par tranche de ${formatBucket(bucketSecondsOf(report))})`);
  console.log('  t (min)'.padEnd(12) + 'prospérité'.padEnd(22) + 'raids cumulés'.padEnd(20) + 'population'.padEnd(16) + 'parties au point');
  const stride = Math.max(1, Math.round(buckets.length / 14));
  for (let index = 0; index < buckets.length; index += stride) {
    const bucket = buckets[index];
    const prosperity = `${bucket.prosperity.p50.toFixed(0)} (${bucket.prosperity.p10.toFixed(0)}–${bucket.prosperity.p90.toFixed(0)})`;
    const raids = `${bucket.raids.p50.toFixed(0)} (${bucket.raids.p90.toFixed(0)} p90)`;
    console.log(`  ${bucket.minute.toFixed(0)}`.padEnd(12) + prosperity.padEnd(22) + raids.padEnd(20) + bucket.population.p50.toFixed(1).padEnd(16) + bucket.games);
  }
  console.log(line);
  if (flags.length) {
    console.log('Points de rythme signalés');
    for (const flag of flags) console.log(`  ! ${flag.kind.toUpperCase()} — ${flag.detail}`);
  } else {
    console.log('Aucun palier ne se détache : durées et raids restent dans la bande habituelle.');
  }
  console.log(line);
}

function agesCsv(report) {
  const rows = ['tier,id,name,requirement,reached,reached_share,minutes_p10,minutes_p50,minutes_p90,prosperity_p50,over_shoot,raids_per_hour,mean_hours'];
  for (const age of report.ages) {
    rows.push([
      age.tier, age.id, age.name, age.requirement, age.reached, age.reachedShare.toFixed(3),
      age.minutes ? age.minutes.p10.toFixed(2) : '',
      age.minutes ? age.minutes.p50.toFixed(2) : '',
      age.minutes ? age.minutes.p90.toFixed(2) : '',
      age.prosperityAtUp ? age.prosperityAtUp.p50.toFixed(0) : '',
      age.overShoot ? age.overShoot.toFixed(2) : '',
      age.raidsPerHour === null ? '' : age.raidsPerHour.toFixed(2),
      age.meanHours === null ? '' : age.meanHours.toFixed(2),
    ].join(','));
  }
  return rows.join('\n');
}

function toCsv(report) {
  const rows = ['minute,tier_p50,prosperity_p10,prosperity_p50,prosperity_p90,raids_p50,raids_p90,population_p50,housing_fill_p50,worker_efficiency_p50,stock_p50,games'];
  for (const bucket of report.buckets) {
    rows.push([
      bucket.minute.toFixed(0),
      bucket.tier.p50.toFixed(1),
      bucket.prosperity.p10.toFixed(1),
      bucket.prosperity.p50.toFixed(1),
      bucket.prosperity.p90.toFixed(1),
      bucket.raids.p50.toFixed(1),
      bucket.raids.p90.toFixed(1),
      bucket.population.p50.toFixed(1),
      bucket.housingFill ? bucket.housingFill.p50.toFixed(1) : '',
      bucket.workerEfficiency ? bucket.workerEfficiency.p50.toFixed(2) : '',
      bucket.stock ? bucket.stock.p50.toFixed(0) : '',
      bucket.games,
    ].join(','));
  }
  return rows.join('\n');
}

function toSvg(report) {
  const width = 1080;
  const panelHeight = 300;
  const topOffset = 52;
  const padding = { left: 64, right: 24, top: 28, bottom: 34 };
  const height = panelHeight * 3 + topOffset + 20;
  const colors = ['#f0c36a', '#8fd3c4', '#e08a76'];
  const buckets = report.buckets;
  const maxMinute = Math.max(1, ...buckets.map((bucket) => bucket.minute));
  const maxProsperity = Math.max(1, ...buckets.map((bucket) => bucket.prosperity.p90));
  const maxRaids = Math.max(1, ...buckets.map((bucket) => bucket.raids.p90));
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = panelHeight - padding.top - padding.bottom;

  const x = (minute) => padding.left + (minute / maxMinute) * plotWidth;
  const axis = (panel, maxValue, showMinutes = true) => {
    const top = topOffset + panel * panelHeight + padding.top;
    const parts = [];
    for (let step = 0; step <= 4; step += 1) {
      const value = (maxValue * step) / 4;
      const y = top + plotHeight - (step / 4) * plotHeight;
      parts.push(`<line x1="${padding.left}" y1="${y.toFixed(1)}" x2="${width - padding.right}" y2="${y.toFixed(1)}" stroke="#ffffff" stroke-opacity="0.08"/>`);
      parts.push(`<text x="${padding.left - 8}" y="${(y + 4).toFixed(1)}" fill="#9fb3ad" font-size="11" text-anchor="end">${Math.round(value)}</text>`);
    }
    if (showMinutes) {
      for (let minute = 0; minute <= maxMinute; minute += Math.max(5, Math.round(maxMinute / 8))) {
        parts.push(`<text x="${x(minute).toFixed(1)}" y="${(top + plotHeight + 14).toFixed(1)}" fill="#9fb3ad" font-size="11" text-anchor="middle">${minute}</text>`);
      }
    }
    return parts.join('');
  };
  const series = (panel, key, maxValue, color) => {
    const top = topOffset + panel * panelHeight + padding.top;
    const y = (value) => top + plotHeight - (value / maxValue) * plotHeight;
    const points = buckets.map((bucket) => `${x(bucket.minute).toFixed(1)},${y(bucket[key].p50).toFixed(1)}`);
    const band = [
      ...buckets.map((bucket) => `${x(bucket.minute).toFixed(1)},${y(bucket[key].p90).toFixed(1)}`),
      ...buckets.slice().reverse().map((bucket) => `${x(bucket.minute).toFixed(1)},${y(bucket[key].p10).toFixed(1)}`),
    ];
    return `<polygon points="${band.join(' ')}" fill="${color}" fill-opacity="0.14"/>`
      + `<polyline points="${points.join(' ')}" fill="none" stroke="${color}" stroke-width="2"/>`;
  };
  const titles = ['Prospérité médiane (bande p10–p90)', 'Raids cumulés (médiane et p90)', 'Achèvement de la campagne'];
  const panels = [
    `${axis(0, maxProsperity)}${series(0, 'prosperity', maxProsperity, colors[0])}`,
    `${axis(1, maxRaids)}${series(1, 'raids', maxRaids, colors[1])}`,
    (() => {
      const top = topOffset + 2 * panelHeight + padding.top;
      const maxDuration = Math.max(1, ...report.ages.map((age) => age.minutes?.p90 || 0));
      const barWidth = plotWidth / report.ages.length;
      const bars = report.ages.map((age, index) => {
        if (!age.minutes) return '';
        const barHeight = (age.minutes.p50 / maxDuration) * plotHeight;
        const bx = padding.left + index * barWidth + barWidth * 0.2;
        const by = top + plotHeight - barHeight;
        return `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${(barWidth * 0.6).toFixed(1)}" height="${barHeight.toFixed(1)}" fill="${colors[2]}" fill-opacity="0.55"/>`
          + `<text x="${(bx + barWidth * 0.3).toFixed(1)}" y="${(by - 6).toFixed(1)}" fill="#e6d9bd" font-size="11" text-anchor="middle">${age.minutes.p50.toFixed(0)}</text>`
          + `<text x="${(bx + barWidth * 0.3).toFixed(1)}" y="${(top + plotHeight + 16).toFixed(1)}" fill="#9fb3ad" font-size="10" text-anchor="middle">${age.name}</text>`;
      }).join('');
      return `${axis(2, maxDuration, false)}${bars}`;
    })(),
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="100%" height="100%" fill="#0b1f24"/>
  <text x="${padding.left}" y="22" fill="#edd69c" font-family="Georgia, serif" font-size="16">Terra Testudo — rythme de ${report.meta.games} parties (minutes de jeu)</text>
  ${panels.map((content, index) => `<g><text x="${padding.left}" y="${topOffset + index * panelHeight - 6}" fill="#cfd8d1" font-family="Georgia, serif" font-size="13">${titles[index]}</text>${content}</g>`).join('')}
  <text x="${padding.left}" y="${height - 6}" fill="#6f8580" font-size="10">graine ${report.meta.seed} · difficulté ${report.meta.difficulty} · tranche ${formatBucket(bucketSecondsOf(report))} · dernier âge : ${report.ages[report.ages.length - 1].name}</text>
</svg>`;
}

// ---------------------------------------------------------------------------
// Parallélisme : les parties sont indépendantes, chaque worker agrège son lot
// puis le processus principal fusionne les tableaux.

function mergeAggregate(target, source) {
  target.games += source.games;
  target.completed += source.completed;
  for (const [reason, count] of source.blocked) target.blocked.set(reason, (target.blocked.get(reason) || 0) + count);
  for (let tier = 0; tier < TIERS.length; tier += 1) {
    target.durations[tier].push(...source.durations[tier]);
    target.prosperityAtUp[tier].push(...source.prosperityAtUp[tier]);
    target.raidsAtUp[tier].push(...source.raidsAtUp[tier]);
    target.raidsByAge[tier].push(...source.raidsByAge[tier]);
    target.timeByAge[tier].push(...source.timeByAge[tier]);
    target.reached[tier] += source.reached[tier];
    for (const [reason, seconds] of Object.entries(source.waitByAge[tier])) {
      target.waitByAge[tier][reason] = (target.waitByAge[tier][reason] || 0) + seconds;
    }
  }
  for (const [bucket, entry] of source.samples) {
    if (!target.samples.has(bucket)) {
      target.samples.set(bucket, {
        prosperity: [], raids: [], population: [], housing: [], workerEfficiency: [], stock: [], tier: [],
      });
    }
    const merged = target.samples.get(bucket);
    for (const key of ['prosperity', 'raids', 'population', 'housing', 'workerEfficiency', 'stock', 'tier']) merged[key].push(...entry[key]);
  }
  mergeCountMap(target.buildingPlaced, source.buildingPlaced);
  mergeCountMap(target.buildingLost, source.buildingLost);
  mergeArrayMap(target.buildingFinal, source.buildingFinal);
  mergeCountMap(target.buildingGames, source.buildingGames);
  mergeCountMap(target.eventCounts, source.eventCounts);
  mergeCountMap(target.eventGames, source.eventGames);
  mergeChoiceMap(target.eventChoices, source.eventChoices);
  mergeCountMap(target.expeditionStarted, source.expeditionStarted);
  mergeCountMap(target.expeditionCompleted, source.expeditionCompleted);
  mergeCountMap(target.expeditionGamesStarted, source.expeditionGamesStarted);
  mergeCountMap(target.expeditionGamesCompleted, source.expeditionGamesCompleted);
  for (const key of ['housingFill', 'housingPopulation', 'housingCapacity', 'workersRequired', 'workersAvailable', 'workerEfficiency', 'builtShare', 'stockTotal', 'accumulation']) {
    target.finals[key].push(...source.finals[key]);
  }
  for (const resource of RESOURCES) target.finals.stock[resource].push(...source.finals.stock[resource]);
  for (const [key, values] of Object.entries(source.totals)) target.totals[key].push(...values);
}

function runChunk(options, start, count) {
  return new Promise((resolveChunk, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { simulate: true, options, start, count } });
    worker.once('message', (data) => resolveChunk({
      ...data,
      blocked: new Map(data.blocked),
      samples: new Map(data.samples),
    }));
    worker.once('error', reject);
    worker.once('exit', (code) => { if (code !== 0) reject(new Error(`Worker arrêté (code ${code})`)); });
  });
}

async function writeOutputs(report, outDir, options) {
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, 'summary.json'), `${JSON.stringify(report, null, 2)}\n`);
  await writeFile(join(outDir, 'curves.csv'), `${toCsv(report)}\n`);
  await writeFile(join(outDir, 'ages.csv'), `${agesCsv(report)}\n`);
  await writeFile(join(outDir, 'curves.svg'), toSvg(report));
  console.log(`Écrit : ${options.out}/summary.json, curves.csv, ages.csv, curves.svg`);
}

function flagSummary(flags) {
  const counts = new Map();
  for (const flag of flags) counts.set(flag.kind, (counts.get(flag.kind) || 0) + 1);
  return counts.size ? [...counts.entries()].map(([kind, count]) => `${count} ${kind}`).join(', ') : 'aucun';
}

// Prérequis dominant de chaque palier, pour comparer les cinq politiques.
function blockingSummary(report) {
  return report.ages
    .filter((age) => age.blocking.length)
    .map((age) => {
      const top = age.blocking[0];
      return `${age.name} : ${BLOCKER_LABELS[top.reason] || top.reason} ${Math.round(top.share * 100)} %`;
    })
    .join(' | ');
}

function printComparison(reports, options) {
  const line = '─'.repeat(118);
  console.log(`\nComparaison des profils — ${options.games} parties, graine ${options.seed}, difficulté ${options.difficulty}, plafond ${options.maxMinutes} min`);
  console.log(line);
  console.log('  profil'.padEnd(14) + 'terminé'.padEnd(9) + 'campagne'.padEnd(11) + 'âges (min)'.padEnd(27) + 'dépassements'.padEnd(28) + 'raids/h'.padEnd(14) + 'drapeaux');
  for (const report of reports) {
    const durations = report.ages.filter((age) => age.minutes).map((age) => age.minutes.p50.toFixed(1)).join(' / ');
    const overShoot = report.ages.filter((age) => age.overShoot !== null).map((age) => `${age.overShoot.toFixed(1)}×`).join(' / ');
    const raids = report.ages.map((age) => (age.raidsPerHour === null ? null : age.raidsPerHour.toFixed(0))).filter((value) => value !== null).join('/');
    const campaign = report.completion.totals.seconds?.p50;
    console.log(`  ${report.meta.bot.profile}`.padEnd(14)
      + `${Math.round(report.completion.share * 100)} %`.padEnd(9)
      + `${Number.isFinite(campaign) ? campaign.toFixed(1) : '—'} min`.padEnd(11)
      + durations.padEnd(27)
      + overShoot.padEnd(28)
      + raids.padEnd(14)
      + flagSummary(report.flags));
  }
  console.log(line);
  console.log('Prérequis dominant de chaque palier (part du temps d’âge où il manque)');
  for (const report of reports) {
    console.log(`  ${report.meta.bot.profile}`.padEnd(14) + (blockingSummary(report) || '—'));
  }
  console.log(line);
}

async function writeComparison(reports, outDir, options) {
  await mkdir(outDir, { recursive: true });
  const comparison = {
    meta: {
      games: options.games,
      seed: options.seed,
      difficulty: options.difficulty,
      maxMinutes: options.maxMinutes,
      bucketSeconds: options.bucketSeconds,
      decisionEverySeconds: options.decisionEvery,
      buildingsPerDecision: options.builds,
      cadence: reports[0]?.meta.cadence || null,
      profiles: reports.map((report) => report.meta.bot),
      generatedAt: new Date().toISOString(),
    },
    profiles: reports.map((report) => ({
      id: report.meta.bot.profile,
      name: report.meta.bot.name,
      policy: report.meta.bot.policy,
      completion: report.completion,
      campaign: report.campaign,
      ages: report.ages,
      buckets: report.buckets,
      flags: report.flags,
      coverage: report.coverage,
    })),
  };
  const curveRows = ['bot,minute,tier_p50,prosperity_p50,population_p50,raids_p50,housing_fill_p50,worker_efficiency_p50,stock_p50'];
  const ageRows = ['bot,tier,name,reached_share,minutes_p50,minutes_p10,minutes_p90,prosperity_p50,over_shoot,raids_per_hour,blocking_top,blocking_share'];
  for (const report of reports) {
    const bot = report.meta.bot.profile;
    for (const bucket of report.buckets) {
      curveRows.push([
        bot,
        bucket.minute.toFixed(0),
        bucket.tier.p50.toFixed(1),
        bucket.prosperity.p50.toFixed(1),
        bucket.population.p50.toFixed(1),
        bucket.raids.p50.toFixed(1),
        bucket.housingFill ? bucket.housingFill.p50.toFixed(1) : '',
        bucket.workerEfficiency ? bucket.workerEfficiency.p50.toFixed(2) : '',
        bucket.stock ? bucket.stock.p50.toFixed(0) : '',
      ].join(','));
    }
    for (const age of report.ages) {
      const top = age.blocking[0];
      ageRows.push([
        bot, age.tier, age.name, age.reachedShare.toFixed(3),
        age.minutes ? age.minutes.p50.toFixed(2) : '',
        age.minutes ? age.minutes.p10.toFixed(2) : '',
        age.minutes ? age.minutes.p90.toFixed(2) : '',
        age.prosperityAtUp ? age.prosperityAtUp.p50.toFixed(0) : '',
        age.overShoot ? age.overShoot.toFixed(2) : '',
        age.raidsPerHour === null ? '' : age.raidsPerHour.toFixed(2),
        top ? top.reason : '',
        top ? top.share.toFixed(3) : '',
      ].join(','));
    }
  }
  await writeFile(join(outDir, 'comparison.json'), `${JSON.stringify(comparison, null, 2)}\n`);
  await writeFile(join(outDir, 'comparison-curves.csv'), `${curveRows.join('\n')}\n`);
  await writeFile(join(outDir, 'comparison-ages.csv'), `${ageRows.join('\n')}\n`);
  console.log(`Écrit : ${options.out}/comparison.json, comparison-curves.csv, comparison-ages.csv`);
}

// Une ligne par difficulté : mêmes mesures de campagne que les summaries, pour
// que comparison.json se lise sans rouvrir chaque dossier.
function difficultyRow(report) {
  const campaign = report.campaign;
  return {
    id: report.meta.difficulty,
    games: report.meta.games,
    completed: report.completion.completed,
    completionShare: campaign.completionShare,
    min: campaign.min,
    p10: campaign.p10,
    p50: campaign.p50,
    p90: campaign.p90,
    max: campaign.max,
    mean: campaign.mean,
    shareWithinBible: campaign.shareWithinBible,
    verdict: campaign.verdict,
  };
}

function printDifficultyComparison(reports, options) {
  const line = '─'.repeat(104);
  const { cadence } = reports[0].meta;
  console.log(`\nComparaison des difficultés — ${options.games} parties par difficulté, graine ${options.seed}, plafond ${options.maxMinutes} min`);
  console.log(`Cadence ${cadence.label} : ${cadence.description}.`);
  console.log(line);
  console.log('  difficulté'.padEnd(14) + 'terminées'.padEnd(12) + 'médiane'.padEnd(11) + 'p10–p90'.padEnd(16) + 'moyenne'.padEnd(11) + 'part 4–8 h');
  for (const report of reports) {
    const row = difficultyRow(report);
    console.log(`  ${row.id}`.padEnd(14)
      + `${row.completed}/${row.games}`.padEnd(12)
      + `${fixed(row.p50, 2)} h`.padEnd(11)
      + `${fixed(row.p10, 2)}–${fixed(row.p90, 2)} h`.padEnd(16)
      + `${fixed(row.mean, 2)} h`.padEnd(11)
      + `${percent(row.shareWithinBible)} (${row.verdict})`);
  }
  console.log(line);
}

async function writeDifficultyComparison(reports, outDir, options) {
  await mkdir(outDir, { recursive: true });
  // La cible et l'unité viennent de l'estimation de campagne, déjà calculée
  // pour chaque série : pas de seconde définition de 4–8 h.
  const { cadence } = reports[0].meta;
  const { unit, bible, basis } = reports[0].campaign;
  const comparison = {
    meta: {
      gamesPerDifficulty: options.games,
      seed: options.seed,
      maxMinutes: options.maxMinutes,
      bucketSeconds: options.bucketSeconds,
      cadence,
      unit,
      basis,
      difficulties: options.difficulties,
      generatedAt: new Date().toISOString(),
    },
    target: bible,
    difficulties: reports.map(difficultyRow),
  };
  await writeFile(join(outDir, 'comparison.json'), `${JSON.stringify(comparison, null, 2)}\n`);
  console.log(`Écrit : ${options.out}/comparison.json`);
}

async function runSimulation(options) {
  const aggregate = createAggregate();
  const started = performance.now();
  const workers = Math.max(1, Math.min(options.workers, options.games));

  if (workers === 1) {
    for (let index = 0; index < options.games; index += 1) {
      accumulate(aggregate, runGame(index, options));
      if (!options.quiet && (index + 1) % 100 === 0) {
        const elapsed = ((performance.now() - started) / 1000).toFixed(0);
        process.stdout.write(`  ${index + 1}/${options.games} parties (${elapsed} s)\r`);
      }
    }
  } else {
    const chunkSize = Math.ceil(options.games / workers);
    let done = 0;
    const chunks = [];
    for (let worker = 0; worker < workers; worker += 1) {
      const start = worker * chunkSize;
      const count = Math.min(chunkSize, options.games - start);
      if (count > 0) chunks.push({ start, count });
    }
    await Promise.all(chunks.map(async ({ start, count }) => {
      const partial = await runChunk(options, start, count);
      mergeAggregate(aggregate, partial);
      done += count;
      if (!options.quiet) {
        const elapsed = ((performance.now() - started) / 1000).toFixed(0);
        process.stdout.write(`  ${done}/${options.games} parties sur ${workers} workers (${elapsed} s)\r`);
      }
    }));
  }
  if (!options.quiet) process.stdout.write(`${' '.repeat(48)}\r`);

  const report = buildReport(aggregate, options);
  const seconds = (performance.now() - started) / 1000;
  return { report, seconds };
}

// Rejoue la même simulation pour chaque valeur demandée (`--bots`,
// `--difficulties`) en gardant les sorties complètes de chaque série dans son
// sous-dossier de --out.
async function runSeries(options, values, derive) {
  const reports = [];
  for (const value of values) {
    const seriesOptions = { ...options, ...derive(value), out: join(options.out, value) };
    const { report, seconds } = await runSimulation(seriesOptions);
    await writeOutputs(report, resolve(projectRoot, seriesOptions.out), seriesOptions);
    reports.push(report);
    if (!options.quiet) console.log(`${value} : ${seconds.toFixed(1)} s`);
  }
  return reports;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const outDir = resolve(projectRoot, options.out);

  // Recalcule seulement les sorties depuis un summary.json déjà produit.
  if (options.renderOnly) {
    const source = resolve(projectRoot, options.renderOnly);
    const report = JSON.parse(await readFile(source, 'utf8'));
    printReport(report);
    await writeOutputs(report, outDir, options);
    return;
  }

  // Enchaîne les difficultés demandées : les sorties complètes de chaque série
  // vont dans son sous-dossier, la comparaison reste à la racine de --out.
  if (options.difficulties) {
    const reports = await runSeries(options, options.difficulties, (difficulty) => ({ difficulty }));
    printDifficultyComparison(reports, options);
    await writeDifficultyComparison(reports, outDir, options);
    return;
  }

  if (options.bots) {
    const reports = await runSeries(options, options.bots, (bot) => ({ bot }));
    printComparison(reports, options);
    await writeComparison(reports, outDir, options);
    return;
  }

  const { report, seconds } = await runSimulation(options);
  printReport(report);
  await writeOutputs(report, outDir, options);
  console.log(`${seconds.toFixed(1)} s pour ${options.games} parties.`);
}

if (!isMainThread && workerData?.simulate) {
  const { options, start, count } = workerData;
  const aggregate = createAggregate();
  for (let index = start; index < start + count; index += 1) {
    accumulate(aggregate, runGame(index, options));
  }
  parentPort.postMessage({ ...aggregate, blocked: [...aggregate.blocked], samples: [...aggregate.samples] });
} else {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
