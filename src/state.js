import {
  BUILDINGS,
  ENEMY_TYPES,
  EXPEDITIONS,
  GAME_VERSION,
  MAX_GRID,
  QUESTS,
  RANDOM_EVENTS,
  SIDE_QUESTS,
  TERRAIN,
  TIERS,
  WORLD_NODE_ARCHETYPES,
} from './data.js';
import { DIALOGUE_IDS } from './dialogues.js';
import { ACHIEVEMENT_IDS, evaluateAchievements } from './achievements.js';
import { HOME_WATERS, REGION_BY_ID, REGIONS, TRAVEL_SECONDS, neighbours, newVoyage, regionOf, sanitizedVoyage, turtleMood, voyageCost } from './voyage.js';

const SAVE_KEY = 'terra-testudo-save-v1';
const AUTOSAVE_KEY = 'terra-testudo-autosave-v1';
const PROFILE_KEY = 'terra-testudo-profile-v1';
export const SAVE_PROFILES = [1, 2, 3];

// Trois profils locaux : le profil 1 garde les clés historiques pour que les
// anciennes sauvegardes restent lisibles sans migration.
function profileKeys(profile) {
  return profile === 1
    ? { save: SAVE_KEY, auto: AUTOSAVE_KEY }
    : { save: `${SAVE_KEY}-p${profile}`, auto: `${AUTOSAVE_KEY}-p${profile}` };
}

export function getActiveProfile() {
  try {
    const stored = Number(localStorage.getItem(PROFILE_KEY));
    return SAVE_PROFILES.includes(stored) ? stored : 1;
  } catch {
    return 1;
  }
}

export function setActiveProfile(profile) {
  const id = Number(profile);
  if (!SAVE_PROFILES.includes(id)) return false;
  try {
    localStorage.setItem(PROFILE_KEY, String(id));
    return true;
  } catch {
    return false;
  }
}

// Résumé léger d'un profil pour le menu : jamais de partie complète chargée.
export function profileSummary(profile = getActiveProfile()) {
  const id = SAVE_PROFILES.includes(Number(profile)) ? Number(profile) : 1;
  const keys = profileKeys(id);
  let best = null;
  for (const key of [keys.save, keys.auto]) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const snapshot = JSON.parse(raw);
      if (!isRecognizableSave(snapshot)) continue;
      const freshness = sanitizedNumber(snapshot.savedAt, 0, 0, Number.MAX_SAFE_INTEGER)
        || sanitizedNumber(snapshot.updatedAt, 0, 0, Number.MAX_SAFE_INTEGER)
        || sanitizedNumber(snapshot.createdAt, 0, 0, Number.MAX_SAFE_INTEGER);
      if (!best || freshness > best.freshness) best = { snapshot, freshness };
    } catch {
      // Un instantané illisible n'efface pas les autres.
    }
  }
  if (!best) return { id, empty: true, cityName: '', turtleName: '', day: 0, tier: 0, savedAt: 0 };
  const snapshot = best.snapshot;
  return {
    id,
    empty: false,
    cityName: sanitizedText(snapshot.cityName, 'Havre-d’Écaille', 32),
    turtleName: sanitizedText(snapshot.turtleName, 'Oroméa', 28),
    day: sanitizedNumber(snapshot.day, 1, 1, 1_000_000_000, true),
    tier: sanitizedNumber(snapshot.tier, 0, 0, TIERS.length - 1, true),
    savedAt: best.freshness,
  };
}
const WORLD_ACTION_COOLDOWNS = {
  trade: 24,
  explore: 42,
  attack: 60,
};

function buildingProgressContribution(buildingId) {
  const data = BUILDINGS[buildingId];
  if (!data) return { prosperity: 0, growth: 0 };
  return {
    prosperity: Math.max(0, Number(data.prosperity) || 0),
    growth: Math.max(1, (Number(data.prosperity) || 0) * 0.12),
  };
}

function removeBuildingProgress(state, building) {
  if (!building) return;
  const fallback = buildingProgressContribution(building.id);
  const stored = building.progressContribution && typeof building.progressContribution === 'object'
    ? building.progressContribution
    : fallback;
  const prosperity = Number.isFinite(Number(stored.prosperity)) ? Math.max(0, Number(stored.prosperity)) : fallback.prosperity;
  const growth = Number.isFinite(Number(stored.growth)) ? Math.max(0, Number(stored.growth)) : fallback.growth;
  state.prosperity = Math.max(0, state.prosperity - prosperity);
  state.growth = Math.max(0, state.growth - growth);
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function mulberry32(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6D2B79F5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function randomInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function pick(rng, values) {
  return values[Math.floor(rng() * values.length)];
}

export function tileKey(x, y) {
  return `${x},${y}`;
}

export function activeBounds(state) {
  const size = TIERS[state.tier].grid;
  const start = Math.floor((MAX_GRID - size) / 2);
  return { start, end: start + size - 1, size };
}

export function isTileActive(state, x, y) {
  // La cité épouse la carapace : un disque, vu en ovale à l'écran.
  const center = Math.floor(MAX_GRID / 2);
  return Math.hypot(x - center, y - center) <= TIERS[state.tier].grid / 2;
}

export function activeTiles(state) {
  return state.tiles.filter((tile) => isTileActive(state, tile.x, tile.y));
}

export function getTile(state, x, y) {
  if (x < 0 || y < 0 || x >= MAX_GRID || y >= MAX_GRID) return null;
  return state.tiles[y * MAX_GRID + x] || null;
}

export function getNeighborTiles(state, x, y) {
  return [
    getTile(state, x - 1, y),
    getTile(state, x + 1, y),
    getTile(state, x, y - 1),
    getTile(state, x, y + 1),
  ].filter(Boolean);
}

// Les parties d'avant la 1.6 tenaient sur un carré de 21 : il reste au cœur du disque.
const LEGACY_GRID = 21;
const LEGACY_OFFSET = (MAX_GRID - LEGACY_GRID) / 2;

function generateTerrain(seed) {
  const rng = mulberry32(seed);
  const tiles = [];
  const center = Math.floor(MAX_GRID / 2);
  const inCore = (x, y) => Math.max(Math.abs(x - center), Math.abs(y - center)) <= LEGACY_GRID / 2;

  // Le cœur d'abord : une graine connue garde son paysage d'origine.
  for (const core of [true, false]) for (let y = 0; y < MAX_GRID; y += 1) {
    for (let x = 0; x < MAX_GRID; x += 1) {
      if (inCore(x, y) !== core) continue;
      const distance = Math.hypot(x - center, y - center) / (LEGACY_GRID * 0.72);
      const r = rng();
      let terrain = 'grass';
      if (r < 0.15) terrain = 'forest';
      else if (r < 0.27) terrain = 'rock';
      else if (r < 0.39) terrain = 'fertile';
      else if (r < 0.44) terrain = 'spring';
      else if (r > 0.92 && distance > 0.35) terrain = 'ridge';
      tiles[y * MAX_GRID + x] = { x, y, terrain, building: null, damage: 0 };
    }
  }

  const force = (dx, dy, terrain) => {
    const tile = tiles[(center + dy) * MAX_GRID + center + dx];
    tile.terrain = terrain;
    tile.building = null;
  };
  force(0, 0, 'grass');
  force(1, 0, 'fertile');
  force(-1, 0, 'forest');
  force(0, 1, 'rock');
  force(0, -1, 'spring');
  force(1, 1, 'grass');
  force(-1, -1, 'grass');
  return tiles;
}

function generateWorldNodes(seed) {
  const rng = mulberry32(seed ^ 0x7f4a7c15);
  const nodes = [];
  const count = 9;
  for (let i = 0; i < count; i += 1) {
    const archetype = pick(rng, WORLD_NODE_ARCHETYPES);
    const name = pick(rng, archetype.names);
    const faction = pick(rng, archetype.factions);
    const minDistance = 0.28;
    nodes.push({
      id: `world-${i}-${Math.floor(rng() * 99999)}`,
      kind: archetype.kind,
      name,
      faction,
      description: archetype.description,
      preferred: archetype.preferred,
      relation: clamp(archetype.relation + randomInt(rng, -12, 12), -100, 100),
      power: randomInt(rng, archetype.power[0], archetype.power[1]),
      angle: (Math.PI * 2 * i) / count + rng() * 0.5,
      distance: minDistance + rng() * 0.58,
      altitude: archetype.kind === 'manta' ? 'air' : 'sea',
      discovered: i < 3,
      visited: false,
      explored: false,
      explorationCount: 0,
      defeated: false,
      cooldown: 0,
      tradeCount: 0,
    });
  }
  return nodes;
}

// Player comfort settings, stored with the save so they survive a reload.
export const TEXT_SCALES = [1, 1.15, 1.3];

export function createGame(options = {}) {
  const seed = Number.isFinite(options.seed) ? options.seed : Math.floor(Math.random() * 2_000_000_000);
  const tiles = generateTerrain(seed);
  const center = Math.floor(MAX_GRID / 2);
  const difficulty = options.difficulty || 'voyage';
  const difficultyData = {
    conte: { raidMultiplier: 0.72, productionMultiplier: 1.18, label: 'Conte' },
    voyage: { raidMultiplier: 1, productionMultiplier: 1, label: 'Voyage' },
    tempete: { raidMultiplier: 1.32, productionMultiplier: 0.92, label: 'Tempête' },
  }[difficulty] || { raidMultiplier: 1, productionMultiplier: 1, label: 'Voyage' };

  const state = {
    version: GAME_VERSION,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    savedAt: 0,
    seed,
    cityName: (options.cityName || 'Havre-d’Écaille').trim().slice(0, 32) || 'Havre-d’Écaille',
    turtleName: (options.turtleName || 'Oroméa').trim().slice(0, 28) || 'Oroméa',
    difficulty,
    difficultyData,
    tier: 0,
    resources: {
      wood: 92,
      stone: 62,
      food: 105,
      spirit: 12,
      pearls: 7,
      parts: 0,
    },
    population: 3,
    prosperity: 14,
    growth: 8,
    harmony: 72,
    vitality: 100,
    satiety: 78,
    day: 1,
    dayProgress: 0.24,
    totalSeconds: 0,
    gameSpeed: 1,
    paused: false,
    weather: 'Clair',
    tiles,
    worldNodes: generateWorldNodes(seed),
    selectedWorldNodeId: null,
    expeditions: [],
    combat: null,
    pendingRaid: null,
    temporaryDefense: 0,
    event: null,
    silence: null,
    voyage: newVoyage(),
    doctrine: null,
    // Fissures laissées par les défaites ; `mended` compte celles que l'essence a refermées.
    scars: { count: 0, mended: 0 },
    // Dernier jour où la tortue a répondu à une caresse.
    greetedOn: 0,
    // Laisse au joueur le temps de suivre le guide et d'installer ses premières défenses.
    nextEventIn: 90,
    nextRaidIn: 180,
    messages: [],
    completedQuests: [],
    claimedQuests: [],
    completedSideQuests: [],
    claimedSideQuests: [],
    seenDialogues: [],
    // Événements résolus (id et choix) : la Chorale s'en souvient après rechargement.
    resolvedEvents: [],
    achievements: [],
    questProgress: {},
    stats: {
      buildingsPlaced: 1,
      buildingsLost: 0,
      expeditionsCompleted: 0,
      raidsWon: 0,
      raidsLost: 0,
      trades: 0,
      worldsVisited: 0,
      enemiesDefeated: 0,
      totalProsperityEarned: 14,
    },
    tutorialStep: 0,
    settings: {
      reduceMotion: false,
      graphics: 'auto',
      textScale: 1,
      highContrast: false,
      soundVolume: 0.8,
      ambientVolume: 0.6,
      musicVolume: 0.7,
      confirmDestructive: true,
    },
  };

  const centerTile = getTile(state, center, center);
  centerTile.building = {
    id: 'home',
    level: 1,
    hp: 100,
    cooldown: 0,
    progressContribution: buildingProgressContribution('home'),
  };
  pushMessage(state, `Bienvenue à ${state.cityName}, sur le dos de ${state.turtleName}.`, 'good');
  pushMessage(state, 'Construisez une ferme, puis faites grandir la cité et sa tortue-monde.', 'info');
  updateQuestProgress(state);
  return state;
}

export function pushMessage(state, text, tone = 'info') {
  state.messages.unshift({ id: `${Date.now()}-${Math.random()}`, text, tone, at: state.totalSeconds });
  state.messages = state.messages.slice(0, 24);
}

export function countBuildings(state, buildingId = null) {
  let count = 0;
  for (const tile of state.tiles) {
    if (!tile.building) continue;
    if (!buildingId || tile.building.id === buildingId) count += 1;
  }
  return count;
}

export function unlockedBuildingIds(state) {
  const ids = new Set();
  for (let tier = 0; tier <= state.tier; tier += 1) {
    for (const id of TIERS[tier].unlocks) ids.add(id);
  }
  return [...ids];
}

export function canAfford(state, cost = {}) {
  return Object.entries(cost).every(([resource, amount]) => (state.resources[resource] || 0) >= amount);
}

export function spendResources(state, cost = {}) {
  if (!canAfford(state, cost)) return false;
  for (const [resource, amount] of Object.entries(cost)) {
    state.resources[resource] = Math.max(0, (state.resources[resource] || 0) - amount);
  }
  return true;
}

export function addResources(state, reward = {}) {
  for (const [resource, amount] of Object.entries(reward)) {
    if (resource === 'prosperity') {
      state.prosperity += amount;
      state.stats.totalProsperityEarned += Math.max(0, amount);
    } else if (resource === 'growth') {
      state.growth += amount;
    } else if (resource === 'harmony') {
      state.harmony = clamp(state.harmony + amount, 0, 100);
    } else if (resource === 'vitality') {
      state.vitality = clamp(state.vitality + amount, 0, getEconomy(state).maxVitality);
    } else if (resource === 'relation') {
      const node = state.worldNodes.find((item) => item.id === state.selectedWorldNodeId && item.discovered && !item.defeated)
        || state.worldNodes.find((item) => item.discovered && !item.defeated);
      if (node) node.relation = clamp(node.relation + amount, -100, 100);
    } else if (resource === 'temporaryDefense') {
      state.temporaryDefense += amount;
    } else {
      state.resources[resource] = Math.max(0, (state.resources[resource] || 0) + amount);
    }
  }
}

export function buildingCostAt(state, buildingId) {
  const building = BUILDINGS[buildingId];
  if (!building) return {};
  const count = countBuildings(state, buildingId);
  const escalation = building.unique ? 1 : 1 + Math.max(0, count - 1) * 0.06;
  return Object.fromEntries(Object.entries(building.cost).map(([resource, amount]) => [resource, Math.ceil(amount * escalation)]));
}

export function validateBuild(state, buildingId, x, y) {
  const data = BUILDINGS[buildingId];
  const tile = getTile(state, x, y);
  if (!data) return { ok: false, reason: 'Bâtiment inconnu.' };
  if (!unlockedBuildingIds(state).includes(buildingId)) return { ok: false, reason: 'Bâtiment non débloqué.' };
  if (!isTileActive(state, x, y)) return { ok: false, reason: 'Cette partie de la carapace n’est pas encore éveillée.' };
  if (!tile) return { ok: false, reason: 'Case invalide.' };
  if (tile.building) return { ok: false, reason: 'Cette case est déjà occupée.' };
  if (!data.allowed.includes(tile.terrain)) return { ok: false, reason: `Terrain incompatible : ${TERRAIN[tile.terrain].name}.` };
  if (data.unique && countBuildings(state, buildingId) > 0) return { ok: false, reason: 'Ce monument est unique.' };
  const cost = buildingCostAt(state, buildingId);
  if (!canAfford(state, cost)) return { ok: false, reason: 'Ressources insuffisantes.' };
  return { ok: true, cost };
}

export function placeBuilding(state, buildingId, x, y) {
  const validation = validateBuild(state, buildingId, x, y);
  if (!validation.ok) return validation;
  if (!spendResources(state, validation.cost)) return { ok: false, reason: 'Ressources insuffisantes.' };
  const tile = getTile(state, x, y);
  const progressContribution = buildingProgressContribution(buildingId);
  tile.building = { id: buildingId, level: 1, hp: 100, cooldown: 0, progressContribution };
  const data = BUILDINGS[buildingId];
  state.prosperity += progressContribution.prosperity;
  state.growth += progressContribution.growth;
  state.stats.totalProsperityEarned += data.prosperity;
  state.stats.buildingsPlaced += 1;
  state.harmony = clamp(state.harmony + (data.harmony || 0) * 0.35, 0, 100);
  pushMessage(state, `${data.name} construit.`, 'good');
  updateQuestProgress(state);
  return { ok: true };
}

// Un bâtiment gagne deux rangs. Les rangs ne demandent ni case ni ouvrier de plus :
// c'est la réponse à une carapace pleine, pas un raccourci pour les premiers âges.
export const MAX_BUILDING_LEVEL = 3;
const LEVEL_COST = [0, 1, 1.5, 2.5];

export function levelFactor(building) {
  return 1 + (clamp(building?.level || 1, 1, MAX_BUILDING_LEVEL) - 1) * 0.4;
}

function levelCost(buildingId, level) {
  const cost = Object.fromEntries(Object.entries(BUILDINGS[buildingId].cost)
    .map(([resource, amount]) => [resource, Math.ceil(amount * LEVEL_COST[level])]));
  if (level > 1) cost.spirit = (cost.spirit || 0) + (level - 1) * 8;
  return cost;
}

export function validateUpgrade(state, x, y) {
  const building = getTile(state, x, y)?.building;
  if (!building) return { ok: false, reason: 'Aucun bâtiment.' };
  if (BUILDINGS[building.id].unique) return { ok: false, reason: 'Un monument naît déjà accompli.' };
  const level = (building.level || 1) + 1;
  if (level > MAX_BUILDING_LEVEL) return { ok: false, reason: 'Rang maximal atteint.' };
  const cost = levelCost(building.id, level);
  if (state.tier < level - 1) return { ok: false, level, cost, reason: `Le rang ${level} demande l’âge « ${TIERS[level - 1].name} ».` };
  if (state.combat && !state.combat.outcome) return { ok: false, level, cost, reason: 'Impossible d’améliorer pendant un raid.' };
  if (!canAfford(state, cost)) return { ok: false, level, cost, reason: 'Ressources insuffisantes.' };
  return { ok: true, level, cost };
}

export function upgradeBuilding(state, x, y) {
  const validation = validateUpgrade(state, x, y);
  if (!validation.ok) return validation;
  spendResources(state, validation.cost);
  const { building } = getTile(state, x, y);
  const gain = buildingProgressContribution(building.id);
  building.level = validation.level;
  // La contribution suit le bâtiment : sa perte ou sa démolition la retire en entier.
  building.progressContribution ||= buildingProgressContribution(building.id);
  for (const key of ['prosperity', 'growth']) {
    const amount = (gain[key] || 0) * 0.5;
    building.progressContribution[key] += amount;
    state[key] += amount;
    if (key === 'prosperity') state.stats.totalProsperityEarned += amount;
  }
  pushMessage(state, `${BUILDINGS[building.id].name} atteint le rang ${building.level}.`, 'good');
  updateQuestProgress(state);
  return { ok: true, level: building.level };
}

export function demolishBuilding(state, x, y) {
  const tile = getTile(state, x, y);
  if (!tile?.building) return { ok: false, reason: 'Aucun bâtiment.' };
  const data = BUILDINGS[tile.building.id];
  if (tile.x === Math.floor(MAX_GRID / 2) && tile.y === Math.floor(MAX_GRID / 2) && tile.building.id === 'home') {
    return { ok: false, reason: 'Le foyer fondateur ne peut pas être démoli.' };
  }
  const refund = {};
  for (let level = 1; level <= (tile.building.level || 1); level += 1) {
    for (const [resource, amount] of Object.entries(levelCost(tile.building.id, level))) refund[resource] = (refund[resource] || 0) + amount * 0.4;
  }
  for (const resource of Object.keys(refund)) refund[resource] = Math.floor(refund[resource]);
  addResources(state, refund);
  removeBuildingProgress(state, tile.building);
  tile.building = null;
  pushMessage(state, `${data.name} démoli : une partie des matériaux a été récupérée.`, 'warn');
  updateQuestProgress(state);
  return { ok: true, refund };
}

export function repairBuilding(state, x, y) {
  const tile = getTile(state, x, y);
  if (!tile?.building || tile.building.hp >= 99.5) return { ok: false, reason: 'Aucune réparation nécessaire.' };
  if (!spendResources(state, repairCost(tile.building.hp))) return { ok: false, reason: 'Matériaux insuffisants.' };
  tile.building.hp = 100;
  pushMessage(state, `${BUILDINGS[tile.building.id].name} réparé.`, 'good');
  return { ok: true };
}

const repairCost = (hp) => ({ wood: Math.ceil((100 - hp) * 0.12), stone: Math.ceil((100 - hp) * 0.16) });

export function damagedTiles(state) {
  return state.tiles.filter((tile) => tile.building && tile.building.hp < 99.5 && isTileActive(state, tile.x, tile.y));
}

// Les plus abîmés d'abord, tant que les matériaux suivent.
export function repairAll(state) {
  const tiles = damagedTiles(state).sort((a, b) => a.building.hp - b.building.hp);
  if (!tiles.length) return { ok: false, reason: 'Aucune réparation nécessaire.' };
  let repaired = 0;
  for (const tile of tiles) {
    if (!spendResources(state, repairCost(tile.building.hp))) break;
    tile.building.hp = 100;
    repaired += 1;
  }
  if (!repaired) return { ok: false, reason: 'Matériaux insuffisants.' };
  pushMessage(state, `${repaired} bâtiment${repaired > 1 ? 's' : ''} réparé${repaired > 1 ? 's' : ''} sur ${tiles.length}.`, 'good');
  return { ok: true, repaired };
}

function terrainMultiplier(tile, buildingId) {
  if (buildingId === 'farm' && tile.terrain === 'fertile') return 1.85;
  if (buildingId === 'lumberCamp' && tile.terrain === 'forest') return 1.35;
  if (buildingId === 'quarry' && tile.terrain === 'rock') return 1.35;
  if ((buildingId === 'temple' || buildingId === 'worldRoot') && tile.terrain === 'spring') return 1.35;
  return 1;
}

function homeNeighborSupport(state, tile) {
  return getNeighborTiles(state, tile.x, tile.y)
    .filter((neighbor) => isTileActive(state, neighbor.x, neighbor.y)
      && ['market', 'greatMarket', 'temple', 'grandSanctuary'].includes(neighbor.building?.id))
    .length;
}

function adjacencyMultiplier(state, tile, buildingId) {
  const neighbors = getNeighborTiles(state, tile.x, tile.y);
  let multiplier = 1;
  if (buildingId === 'farm') {
    // The reservoir is described as a strong neighbour boost, so it outweighs the simple well.
    for (const neighbor of neighbors) {
      if (neighbor.building?.id === 'reservoir') multiplier += 0.34;
      else if (neighbor.building?.id === 'well') multiplier += 0.18;
    }
  }
  const data = BUILDINGS[buildingId];
  if (data?.defense > 0 && data.targets?.length) {
    const walls = neighbors.filter((neighbor) => ['palisade', 'stoneWall'].includes(neighbor.building?.id)).length;
    multiplier += walls * 0.08;
  }
  return multiplier;
}

export function getEconomy(state) {
  const totals = {
    production: { wood: 0, stone: 0, food: 0, spirit: 0, pearls: 0, parts: 0, vitality: 0, growth: 0 },
    upkeep: { food: 0 },
    housing: 2,
    workersRequired: 0,
    defense: state.temporaryDefense || 0,
    seaDefense: state.temporaryDefense || 0,
    airDefense: state.temporaryDefense || 0,
    armor: 0,
    harmonyBonus: 0,
    maxVitality: 100 + state.tier * 45,
    buildingCount: 0,
  };

  const activeBuildings = [];
  for (const tile of state.tiles) {
    if (!tile.building || !isTileActive(state, tile.x, tile.y)) continue;
    const data = BUILDINGS[tile.building.id];
    if (!data) continue;
    activeBuildings.push({ tile, data });
    const homeSupport = tile.building.id === 'home' ? homeNeighborSupport(state, tile) : 0;
    const rank = levelFactor(tile.building);
    totals.housing += Math.floor((data.housing || 0) * rank) + homeSupport;
    totals.workersRequired += data.workers || 0;
    totals.armor += (data.armor || 0) * rank;
    totals.maxVitality += (data.armor || 0) * rank;
    totals.harmonyBonus += (data.harmony || 0) + homeSupport * 2;
    totals.buildingCount += 1;
  }

  totals.housing = Math.min(totals.housing, TIERS[state.tier].populationCap);
  const availableWorkers = Math.max(1, Math.floor(state.population * 0.72));
  const workerEfficiency = totals.workersRequired > 0 ? clamp(availableWorkers / totals.workersRequired, 0.28, 1) : 1;
  totals.availableWorkers = availableWorkers;
  totals.workerEfficiency = workerEfficiency;

  for (const { tile, data } of activeBuildings) {
    const hpFactor = clamp(tile.building.hp / 100, 0.2, 1);
    const efficiency = data.workers > 0 ? workerEfficiency : 1;
    const multiplier = terrainMultiplier(tile, tile.building.id) * adjacencyMultiplier(state, tile, tile.building.id) * hpFactor * efficiency * levelFactor(tile.building);
    for (const [resource, amount] of Object.entries(data.production || {})) {
      totals.production[resource] = (totals.production[resource] || 0) + amount * multiplier;
    }
    for (const [resource, amount] of Object.entries(data.upkeep || {})) {
      totals.upkeep[resource] = (totals.upkeep[resource] || 0) + amount * hpFactor;
    }
    if (data.defense) {
      const defense = data.defense * adjacencyMultiplier(state, tile, tile.building.id) * hpFactor * efficiency * levelFactor(tile.building);
      totals.defense += defense;
      if (data.targets?.includes('sea')) totals.seaDefense += defense;
      if (data.targets?.includes('air')) totals.airDefense += defense;
    }
  }

  totals.upkeep.food += state.population * 0.018;
  const weatherModifiers = {
    'Pluie nourricière': { food: 1.16, spirit: 1.05 },
    'Brume nacrée': { pearls: 1.12, wood: 0.96 },
    'Vents hauts': { spirit: 1.10, food: 0.94 },
    'Mer d’huile': { food: 1.05, pearls: 1.05 },
    'Orage lointain': { parts: 1.08, spirit: 1.08 },
  }[state.weather] || {};
  for (const [resource, multiplier] of Object.entries(weatherModifiers)) {
    totals.production[resource] = (totals.production[resource] || 0) * multiplier;
  }
  for (const [resource, multiplier] of Object.entries(regionOf(state).modifiers)) {
    totals.production[resource] = (totals.production[resource] || 0) * multiplier;
  }
  totals.seaDefense *= doctrineFactor(state, 'sea');
  totals.airDefense *= doctrineFactor(state, 'air');
  totals.net = {};
  for (const resource of ['wood', 'stone', 'food', 'spirit', 'pearls', 'parts']) {
    totals.net[resource] = (totals.production[resource] || 0) * state.difficultyData.productionMultiplier - (totals.upkeep[resource] || 0);
  }
  return totals;
}

// Doctrine (bible §2.4) : la voie choisie frappe plus fort, l'autre un peu moins.
export const DOCTRINES = {
  sea: { name: 'Doctrine de la Marée', text: 'Défenses contre la mer +18 %, contre le ciel −10 %.' },
  air: { name: 'Doctrine du Zénith', text: 'Défenses contre le ciel +18 %, contre la mer −10 %.' },
};
export const DOCTRINE_TIER = 1;
const DOCTRINE_COST = { spirit: 40 };

export const doctrineCost = (state) => (state.doctrine ? DOCTRINE_COST : {});

function doctrineFactor(state, type) {
  if (!state.doctrine) return 1;
  return state.doctrine === type ? 1.18 : 0.9;
}

export function chooseDoctrine(state, id) {
  if (!Object.hasOwn(DOCTRINES, id)) return { ok: false, reason: 'Doctrine inconnue.' };
  if (state.tier < DOCTRINE_TIER) return { ok: false, reason: `Une doctrine demande le rang ${TIERS[DOCTRINE_TIER].name}.` };
  if (state.doctrine === id) return { ok: false, reason: 'Cette doctrine est déjà la vôtre.' };
  if (state.combat) return { ok: false, reason: 'On ne change pas de doctrine pendant un raid.' };
  if (!spendResources(state, doctrineCost(state))) return { ok: false, reason: `Changer de doctrine coûte ${DOCTRINE_COST.spirit} essence.` };
  state.doctrine = id;
  pushMessage(state, `${DOCTRINES[id].name} adoptée. ${DOCTRINES[id].text}`, 'good');
  return { ok: true };
}

// Caresser la tortue : elle répond une fois par jour, selon son humeur.
export function greetTurtle(state) {
  if (state.combat && !state.combat.outcome) return { ok: false, reason: `${state.turtleName} surveille les assaillants.` };
  const mood = turtleMood(state, getEconomy(state).maxVitality);
  const fresh = state.greetedOn !== state.day;
  if (fresh) {
    state.greetedOn = state.day;
    state.harmony = clamp(state.harmony + 2, 0, 100);
    addResources(state, { spirit: 1 + state.tier });
  }
  return { ok: true, fresh, mood, text: `${mood.text}${fresh ? ' Une source affleure sous votre main.' : ''}` };
}

export function voyageBlocked(state, id) {
  const region = REGION_BY_ID[id];
  if (!region || !neighbours(state.voyage.region).includes(region)) return 'Le courant ne mène pas là d’ici.';
  if (state.voyage.heading) return 'La tortue est déjà en route.';
  if (state.combat || state.pendingRaid) return 'La tortue ne change pas de cap sous la menace.';
  if (state.tier < region.tier) return `Ces eaux demandent le rang ${TIERS[region.tier].name}.`;
  if (!canAfford(state, voyageCost(state))) return `Il faut ${voyageCost(state).food} vivres pour la route.`;
  return null;
}

export function setCourse(state, id) {
  const reason = voyageBlocked(state, id);
  if (reason) return { ok: false, reason };
  spendResources(state, voyageCost(state));
  Object.assign(state.voyage, { heading: id, remaining: TRAVEL_SECONDS });
  state.satiety = clamp(state.satiety - 6, 0, 100);
  pushMessage(state, `${state.turtleName} prend le courant vers ${REGION_BY_ID[id].name}.`, 'info');
  return { ok: true };
}

function advanceVoyage(state, seconds) {
  const { voyage } = state;
  if (!voyage.heading) return;
  voyage.remaining -= seconds;
  if (voyage.remaining > 0) return;
  const region = REGION_BY_ID[voyage.heading];
  Object.assign(voyage, { region: region.id, heading: null, remaining: 0 });
  if (!voyage.seen.includes(region.id)) voyage.seen.push(region.id);
  pushMessage(state, `${region.name} : ${region.effect}`, 'info');
  if (!voyage.known.includes(region.id)) {
    voyage.known.push(region.id);
    addResources(state, { spirit: 10 + state.tier * 4, pearls: 4 + state.tier * 2, prosperity: 4 });
    const hidden = region.id === 'atolls' && state.worldNodes.find((node) => !node.discovered);
    if (hidden) hidden.discovered = true;
    pushMessage(state, `Eaux nouvelles : ${region.short} entre au codex${hidden ? `, et ${hidden.name} apparaît sur la carte` : ''}.`, 'legend');
  }
  // La boucle se ferme là où la première maison fut fondée.
  if (region.id === 'ecume' && voyage.seen.length === REGIONS.length) {
    voyage.tours += 1;
    voyage.seen = ['ecume'];
    const first = voyage.tours === 1;
    addResources(state, first ? { spirit: 60, pearls: 60, growth: 12, prosperity: 15 } : { spirit: 24, pearls: 20, growth: 4, prosperity: 5 });
    state.harmony = clamp(state.harmony + 10, 0, 100);
    pushMessage(state, `Le Grand Tour est bouclé${first ? '' : ` pour la ${voyage.tours}e fois`}. ${state.turtleName} reconnaît l’eau où elle est née.`, 'legend');
  }
}

export function feedTurtle(state) {
  const cost = { food: 28 };
  if (!spendResources(state, cost)) return { ok: false, reason: 'Il faut 28 vivres.' };
  state.satiety = clamp(state.satiety + 26, 0, 100);
  state.growth += 2.5;
  state.harmony = clamp(state.harmony + 1, 0, 100);
  pushMessage(state, `${state.turtleName} a été nourrie. Sa marche devient plus assurée.`, 'good');
  return { ok: true };
}

// Prérequis de prospérité, essence, croissance, harmonie et satiété encore
// manquants pour le prochain âge. Exporté pour que le harnais de simulation
// mesure le prérequis qui bloque réellement chaque palier sans dupliquer les
// seuils de `TIERS`.
export function evolutionShortfalls(state) {
  if (state.tier >= TIERS.length - 1) return [];
  const next = TIERS[state.tier + 1];
  const missing = [];
  if (state.prosperity < next.prosperityRequired) missing.push({ key: 'prosperity', label: `${Math.ceil(next.prosperityRequired - state.prosperity)} prospérité` });
  if (state.resources.spirit < next.spiritRequired) missing.push({ key: 'spirit', label: `${Math.ceil(next.spiritRequired - state.resources.spirit)} essence` });
  if (state.growth < next.growthRequired) missing.push({ key: 'growth', label: `${Math.ceil(next.growthRequired - state.growth)} croissance` });
  if (state.harmony < 45) missing.push({ key: 'harmony', label: 'harmonie à 45 minimum' });
  if (state.satiety < 35) missing.push({ key: 'satiety', label: 'satiété à 35 minimum' });
  return missing;
}

export function canEvolve(state) {
  if (state.tier >= TIERS.length - 1) return { ok: false, reason: 'La forme elder ultime est déjà atteinte.' };
  if (state.event) return { ok: false, reason: 'Résolvez l’événement en cours avant de lancer le rituel.' };
  if (state.pendingRaid) return { ok: false, reason: 'La menace en approche doit être repoussée avant le rituel.' };
  if (state.combat) return { ok: false, reason: 'Impossible d’évoluer pendant un raid.' };
  const next = TIERS[state.tier + 1];
  const missing = evolutionShortfalls(state).map((item) => item.label);
  return missing.length ? { ok: false, reason: `Il manque : ${missing.join(', ')}.` } : { ok: true, next };
}

// Nombre de mondes révélés sur la carte pour un âge donné : le rituel éveille
// toujours les mêmes premières positions, dans l'ordre de l'archipel.
export function revealedWorldCount(state, tier = state.tier) {
  return Math.min(state.worldNodes.length, 3 + tier * 2);
}

export function evolve(state) {
  const validation = canEvolve(state);
  if (!validation.ok) return validation;
  const next = validation.next;
  const ritualCost = Math.ceil(next.spiritRequired * 0.45);
  state.resources.spirit = Math.max(0, state.resources.spirit - ritualCost);
  state.tier += 1;
  state.vitality = getEconomy(state).maxVitality;
  state.satiety = clamp(state.satiety - 12, 0, 100);
  state.harmony = clamp(state.harmony + 10, 0, 100);
  state.prosperity += 20 * state.tier;
  state.stats.totalProsperityEarned += 20 * state.tier;
  const revealCount = revealedWorldCount(state);
  for (let i = 0; i < revealCount; i += 1) state.worldNodes[i].discovered = true;
  pushMessage(state, `${state.turtleName} devient ${next.name}. Une nouvelle région de carapace s’éveille !`, 'legend');
  updateQuestProgress(state);
  return { ok: true, tier: state.tier };
}

export function currentQuest(state) {
  return QUESTS.find((quest) => !state.claimedQuests.includes(quest.id)) || null;
}

export function questValue(state, quest) {
  if (!quest) return 0;
  if (quest.type === 'building') return countBuildings(state, quest.target);
  if (quest.type === 'population') return Math.floor(state.population);
  if (quest.type === 'tier') return state.tier;
  if (quest.type === 'expedition') return state.stats.expeditionsCompleted;
  if (quest.type === 'victory') return state.stats.raidsWon;
  if (quest.type === 'worlds') return state.stats.worldsVisited;
  if (quest.type === 'trades') return state.stats.trades;
  if (quest.type === 'allies') return state.worldNodes.filter((node) => !node.defeated && node.relation >= 25).length;
  if (quest.type === 'defeated') return state.worldNodes.filter((node) => node.defeated).length;
  return state.questProgress[quest.id] || 0;
}

// Les objectifs d'archipel s'ouvrent par palier et restent optionnels : ils ne
// bloquent ni la campagne ni la quête principale.
export function availableSideQuests(state) {
  return SIDE_QUESTS.filter((quest) => state.tier >= (quest.minTier || 0));
}

export function updateQuestProgress(state) {
  for (const quest of QUESTS) {
    state.questProgress[quest.id] = questValue(state, quest);
    if (questValue(state, quest) >= quest.amount && !state.completedQuests.includes(quest.id)) {
      state.completedQuests.push(quest.id);
      pushMessage(state, `Objectif accompli : ${quest.title}. Récompense disponible.`, 'legend');
    }
  }
  for (const quest of availableSideQuests(state)) {
    state.questProgress[quest.id] = questValue(state, quest);
    if (questValue(state, quest) >= quest.amount && !state.completedSideQuests.includes(quest.id)) {
      state.completedSideQuests.push(quest.id);
      pushMessage(state, `Objectif d’archipel accompli : ${quest.title} (${quest.faction}).`, 'good');
    }
  }
  for (const achievement of evaluateAchievements(state)) {
    pushMessage(state, `Succès débloqué : ${achievement.title}.`, 'legend');
  }
}

export function claimQuest(state, questId) {
  const quest = QUESTS.find((item) => item.id === questId);
  if (!quest || !state.completedQuests.includes(questId) || state.claimedQuests.includes(questId)) {
    return { ok: false, reason: 'Récompense indisponible.' };
  }
  addResources(state, quest.reward);
  state.claimedQuests.push(questId);
  pushMessage(state, `Récompense reçue : ${quest.title}.`, 'good');
  updateQuestProgress(state);
  return { ok: true };
}

export function claimSideQuest(state, questId) {
  const quest = SIDE_QUESTS.find((item) => item.id === questId);
  if (!quest || !state.completedSideQuests.includes(questId) || state.claimedSideQuests.includes(questId)) {
    return { ok: false, reason: 'Récompense indisponible.' };
  }
  addResources(state, quest.reward);
  state.claimedSideQuests.push(questId);
  pushMessage(state, `Récompense d’archipel reçue : ${quest.title}.`, 'good');
  updateQuestProgress(state);
  return { ok: true };
}

export function expeditionAvailable(state, expedition) {
  for (const [buildingId, amount] of Object.entries(expedition.requirements || {})) {
    if (countBuildings(state, buildingId) < amount) return false;
  }
  return true;
}

export function startExpedition(state, expeditionId) {
  const data = EXPEDITIONS.find((item) => item.id === expeditionId);
  if (!data) return { ok: false, reason: 'Expédition inconnue.' };
  if (state.event) return { ok: false, reason: 'Résolvez l’événement en cours avant de préparer une expédition.' };
  if (state.pendingRaid) return { ok: false, reason: 'Une menace approche : les équipages doivent défendre la cité.' };
  if (state.combat) return { ok: false, reason: 'Les équipages sont mobilisés par le raid en cours.' };
  if (!expeditionAvailable(state, data)) return { ok: false, reason: 'Infrastructure requise non construite.' };
  if (state.expeditions.length >= 2 + (countBuildings(state, 'academy') > 0 ? 1 : 0)) return { ok: false, reason: 'Toutes les équipes sont déjà parties.' };
  const cost = { food: Math.max(8, Math.ceil(data.duration * 0.32)) };
  if (!spendResources(state, cost)) return { ok: false, reason: 'Pas assez de vivres pour préparer l’expédition.' };
  const academyBonus = countBuildings(state, 'academy') * 0.12;
  state.expeditions.push({
    id: `${data.id}-${Date.now()}-${Math.random()}`,
    dataId: data.id,
    remaining: data.duration * (1 - Math.min(0.35, academyBonus)),
    total: data.duration * (1 - Math.min(0.35, academyBonus)),
    danger: data.danger,
  });
  pushMessage(state, `Expédition lancée : ${data.name}.`, 'info');
  return { ok: true };
}

function rollReward(state, ranges, salt) {
  const rng = mulberry32((state.seed ^ Math.floor(state.totalSeconds * 1000) ^ hashString(salt)) >>> 0);
  const reward = {};
  for (const [resource, [min, max]] of Object.entries(ranges)) reward[resource] = randomInt(rng, min, max);
  return reward;
}

function completeExpedition(state, expedition) {
  const data = EXPEDITIONS.find((item) => item.id === expedition.dataId);
  if (!data) return;
  const reward = rollReward(state, data.reward, expedition.id);
  const rng = mulberry32(hashString(expedition.id) ^ state.seed);
  const accident = rng() < data.danger * state.difficultyData.raidMultiplier;
  if (accident) {
    for (const resource of Object.keys(reward)) reward[resource] = Math.floor(reward[resource] * 0.62);
    state.harmony = clamp(state.harmony - 2, 0, 100);
    pushMessage(state, `${data.name} revient après un incident. La cargaison est réduite.`, 'warn');
  } else {
    pushMessage(state, `${data.name} revient avec une riche cargaison.`, 'good');
  }
  if (HOME_WATERS[data.id] === state.voyage.region) for (const resource of Object.keys(reward)) reward[resource] = Math.round(reward[resource] * 1.25);
  addResources(state, reward);
  state.stats.expeditionsCompleted += 1;
  state.growth += 4 + data.duration * 0.04;
  updateQuestProgress(state);
}

export function triggerRandomEvent(state) {
  if (state.event || state.combat) return false;
  const rng = mulberry32((state.seed + Math.floor(state.totalSeconds * 17)) >>> 0);
  // Une fois sur trois environ, la rencontre est propre à la région traversée.
  const local = RANDOM_EVENTS.filter((item) => item.region === state.voyage.region);
  const pool = rng() < 0.3 && local.length ? local : RANDOM_EVENTS.filter((item) => !item.region);
  const event = { ...pick(rng, pool), openedAt: state.totalSeconds };
  state.event = event;
  state.paused = true;
  return true;
}

// Scène unique du Long Silence (bible §12.8) : antagoniste de fond, trois issues.
export const SILENCE_EVENT = {
  id: 'longSilence',
  title: 'Le Long Silence',
  text: 'Sous la carapace, une forme plus vieille que l’archipel monte des Fosses. Elle ne cherche pas la guerre : elle cherche à finir un rêve.',
  choices: [
    { id: 'end', label: 'Achever le rêve', effect: { spirit: 60, harmony: -6 } },
    { id: 'lull', label: 'Endormir le Silence', effect: { growth: 45, spirit: 30, harmony: 4 } },
    { id: 'release', label: 'Le laisser partir', effect: { pearls: 70, spirit: 25, harmony: 2 } },
  ],
};

export function silenceReady(state) {
  if (!state || state.silence) return false;
  if ((Number(state.tier) || 0) < TIERS.length - 1) return false;
  if (!state.campaign?.celebrated) return false;
  return (state.worldNodes || []).some((node) => node.kind === 'leviathan' && (node.visited || node.explored || node.defeated));
}

export function triggerSilenceEvent(state) {
  if (!silenceReady(state) || state.event || state.combat || state.pendingRaid) return false;
  state.event = { ...SILENCE_EVENT, silence: true, openedAt: state.totalSeconds };
  state.paused = true;
  pushMessage(state, 'Une forme ancienne monte des Fosses : le Long Silence est là.', 'legend');
  return true;
}

function applySilenceOutcome(state, outcome) {
  const leviathans = state.worldNodes.filter((node) => node.kind === 'leviathan');
  const living = leviathans.filter((node) => !node.defeated);
  state.silence = outcome;
  if (outcome === 'end') {
    for (const node of living) Object.assign(node, { defeated: true, power: 0, relation: -20 });
    for (const node of state.worldNodes) {
      if (node.kind !== 'leviathan' && !node.defeated) node.relation = clamp(node.relation - 8, -100, 100);
    }
    pushMessage(state, 'Le Long Silence est achevé. Les Fosses se souviennent de ce que vous n’avez pas laissé couler.', 'legend');
  } else if (outcome === 'lull') {
    for (const node of living) Object.assign(node, { power: 0, relation: Math.max(0, node.relation) });
    pushMessage(state, 'Le Long Silence s’endort. Les rejetons cessent de monter vers la lumière.', 'legend');
  } else if (outcome === 'release') {
    for (const node of living) Object.assign(node, { power: Math.max(0, node.power * 0.5), relation: clamp(node.relation + 20, -100, 100) });
    pushMessage(state, 'Le Long Silence s’éloigne vers le Grand Tour. Il se souviendra de votre porte ouverte.', 'legend');
  }
  updateQuestProgress(state);
}

export function resolveEvent(state, choiceIndex) {
  if (!state.event) return { ok: false, reason: 'Aucun événement.' };
  const choice = state.event.choices[choiceIndex];
  if (!choice) return { ok: false, reason: 'Choix invalide.' };
  if (choice.cost && !spendResources(state, choice.cost)) return { ok: false, reason: 'Ressources insuffisantes pour ce choix.' };
  addResources(state, choice.effect || {});
  pushMessage(state, `${state.event.title} : ${choice.label}.`, 'info');
  const isSilence = Boolean(state.event.silence);
  state.resolvedEvents = [
    ...(Array.isArray(state.resolvedEvents) ? state.resolvedEvents : []),
    { id: state.event.id, choice: choice.id ?? choiceIndex },
  ].slice(-40);
  state.event = null;
  state.paused = false;
  state.nextEventIn = 65 + Math.random() * 55;
  if (isSilence) applySilenceOutcome(state, choice.id);
  return { ok: true };
}

// Dégâts par seconde que la cité oppose à un type d'assaillant.
function firepower(state, type) {
  return state.tiles.reduce((total, tile) => {
    const data = tile.building && isTileActive(state, tile.x, tile.y) ? BUILDINGS[tile.building.id] : null;
    if (!data?.defense || !data.targets?.includes(type)) return total;
    return total + data.defense * (data.fireRate || 1) * levelFactor(tile.building) * clamp(tile.building.hp / 100, 0.25, 1);
  }, 0);
}

// Secondes de feu continu qu'une vague doit pouvoir encaisser face à une cité bien armée.
const SIEGE_SECONDS = 18;
// Après le premier âge, les assaillants chargent : le raid reste court et les pouvoirs comptent.
const CHARGE = 2;
const WAVE_SIZE = 12;

function buildEnemyWave(state, forcedType = null, sourceNode = null) {
  const rng = mulberry32((state.seed ^ Math.floor(state.totalSeconds * 100) ^ 0xaf35) >>> 0);
  const tier = state.tier;
  const type = forcedType || (rng() > 0.48 ? 'sea' : 'air');
  const pool = type === 'sea' ? ['skiff', 'rammer', 'abyssSpawn'] : ['glider', 'bomber', 'stormRay'];
  const sourcePower = sourceNode ? clamp(Number(sourceNode.power) || 0, 0, 150) : 0;
  const sourceBudgetMultiplier = sourceNode ? clamp(0.75 + sourcePower / 180, 0.78, 1.65) : 1;
  const sourceUnitMultiplier = sourceNode ? clamp(0.9 + sourcePower / 400, 0.9, 1.28) : 1;
  // Une cité bien armée attire une flotte à sa mesure ; une cité faible n'en est pas punie.
  const siege = tier >= 1 ? firepower(state, type) * SIEGE_SECONDS : 0;
  const budget = Math.max(28 + tier * 28 + state.prosperity * 0.035, siege) * state.difficultyData.raidMultiplier * sourceBudgetMultiplier;
  const enemies = [];
  const heading = rng() * Math.PI * 2;
  let spent = 0;
  let guard = 0;
  while ((spent < budget || (tier >= 1 && enemies.length < 2)) && guard < WAVE_SIZE) {
    guard += 1;
    const maxIndex = Math.min(pool.length - 1, Math.floor(tier / 2) + (rng() > 0.72 ? 1 : 0));
    const id = pool[randomInt(rng, 0, maxIndex)];
    const base = ENEMY_TYPES[id];
    const scale = (0.88 + tier * 0.12 + rng() * 0.22) * sourceUnitMultiplier;
    // L'angle d'or répartit la vague autour de la carapace : aucun assaillant n'en cache un autre.
    const angle = (heading + guard * 2.399 + rng() * 0.3) % (Math.PI * 2);
    // Le capitaine remplace plusieurs assaillants : son poids est pris sur le budget de la vague.
    const captain = tier >= 1 && enemies.length === 0;
    const toughness = captain ? (sourceNode?.kind === 'leviathan' ? 2.6 : 1.8) : 1;
    enemies.push({
      uid: `enemy-${Date.now()}-${guard}-${Math.floor(rng() * 9999)}`,
      id,
      type: base.type,
      captain,
      hp: base.hp * scale * toughness,
      maxHp: base.hp * scale * toughness,
      speed: base.speed * (0.86 + rng() * 0.28) * (captain ? 0.82 : 1) * (tier >= 1 ? CHARGE : 1),
      damage: base.damage * scale * (captain ? 1.3 : 1),
      angle,
      distance: 1.18 + rng() * 0.25 + Math.floor((guard - 1) / 4) * 0.16,
      laneOffset: (rng() - 0.5) * 0.20,
      hitFlash: 0,
    });
    spent += base.hp * toughness;
  }
  // Une flotte complète mais trop légère devient plus coriace, jamais plus nombreuse.
  const toughen = clamp(budget / spent, 1, 3);
  for (const enemy of enemies) {
    enemy.hp *= toughen;
    enemy.maxHp *= toughen;
  }
  return { type, enemies, sourceNodeId: sourceNode?.id || null };
}

export function startRaid(state, forcedType = null, sourceNode = null) {
  if (state.combat) return { ok: false, reason: 'Un combat est déjà en cours.' };
  const wave = buildEnemyWave(state, forcedType, sourceNode);
  state.combat = {
    id: `raid-${Date.now()}`,
    type: wave.type,
    enemies: wave.enemies,
    projectiles: [],
    elapsed: 0,
    sourceNodeId: wave.sourceNodeId,
    outcome: null,
    reward: {},
    damageTaken: 0,
    breaches: 0,
    kills: 0,
    looted: { food: 0, pearls: 0 },
    temporaryCooldown: 0,
    focusId: null,
    powers: { surge: 0, shell: 0, volley: 0 },
    shellTime: 0,
    volleyTime: 0,
  };
  state.pendingRaid = null;
  state.paused = false;
  pushMessage(state, `ALERTE : raid ${wave.type === 'sea' ? 'maritime' : 'aérien'} en approche !`, 'danger');
  return { ok: true };
}

// Au-delà, un assaillant est encore sous l'horizon : ni visible ni visable.
export const ARRIVAL = 1.32;

// Un assaillant tire en approchant. Ses tirs entament le choc final d'autant :
// un raid qui passe ne fait pas plus de dégâts, un ennemi vite coulé en fait moins.
export const SHOT_RANGE = 1.1;
const SHOT_SHARE = 0.02;
const SHOT_LIMIT = 0.1;

// Pouvoirs de la tortue pendant un raid. Coûts et recharges se lisent dans l'interface.
export const COMBAT_POWERS = {
  surge: { name: 'Ressac', key: 'R', cost: { spirit: 6 }, cooldown: 16, text: 'Une vague repousse et blesse tous les assaillants, surtout ceux de la mer.' },
  shell: { name: 'Repli', key: 'C', cost: { food: 10 }, cooldown: 26, duration: 7, text: 'La tortue rentre la tête : 70 % de dégâts en moins, mais des tirs deux fois plus lents.' },
  volley: { name: 'Tir de barrage', key: 'T', cost: { wood: 14 }, cooldown: 22, duration: 6, text: 'Toutes les défenses tirent deux fois plus vite.' },
};

export function useCombatPower(state, id) {
  const power = COMBAT_POWERS[id];
  const combat = state.combat;
  if (!power || !combat || combat.outcome) return { ok: false, reason: 'Aucun raid en cours.' };
  if (combat.powers[id] > 0) return { ok: false, reason: `${power.name} : encore ${Math.ceil(combat.powers[id])} s.` };
  if (!spendResources(state, power.cost)) return { ok: false, reason: `${power.name} : ressources insuffisantes.` };
  combat.powers[id] = power.cooldown;
  if (id === 'shell') combat.shellTime = power.duration;
  if (id === 'volley') combat.volleyTime = power.duration;
  if (id === 'surge') {
    for (const enemy of combat.enemies) {
      if (enemy.hp <= 0 || enemy.distance > ARRIVAL) continue;
      const grip = (enemy.type === 'sea' ? 1 : 0.55) * (enemy.captain ? 0.6 : 1);
      enemy.distance = Math.max(enemy.distance, Math.min(1.25, enemy.distance + 0.26 * grip));
      enemy.hp -= (9 + state.tier * 6) * grip;
      if (enemy.salvo > 0) {
        enemy.salvo = 'broken';
        pushMessage(state, 'Le ressac brise la salve du capitaine.', 'good');
      }
      enemy.hitFlash = 0.2;
    }
  }
  return { ok: true };
}

export function focusEnemy(state, uid) {
  const combat = state.combat;
  const enemy = combat && !combat.outcome && combat.enemies.find((item) => item.uid === uid && item.hp > 0 && item.distance <= ARRIVAL);
  if (!enemy) return { ok: false, reason: 'Cette cible n’est plus à portée.' };
  combat.focusId = combat.focusId === uid ? null : uid;
  return { ok: true, enemy, focused: combat.focusId === uid };
}

function chooseDefenseTarget(state, data, enemies) {
  const valid = enemies.filter((enemy) => enemy.hp > 0 && (!data.targets || data.targets.includes(enemy.type)) && enemy.distance <= (data.range || 0.75));
  valid.sort((a, b) => a.distance - b.distance);
  return valid.find((enemy) => enemy.uid === state.combat.focusId) || valid[0] || null;
}

function applySplash(enemies, target, damage) {
  for (const enemy of enemies) {
    if (enemy.uid === target.uid || enemy.hp <= 0) continue;
    const angular = Math.abs(Math.atan2(Math.sin(enemy.angle - target.angle), Math.cos(enemy.angle - target.angle)));
    if (angular < 0.28 && Math.abs(enemy.distance - target.distance) < 0.18) {
      enemy.hp -= damage * 0.35;
      enemy.hitFlash = 0.12;
    }
  }
}

// Chaque assaillant a son métier (bible §7.2). `turtle` : part du choc prise par la tortue ;
// `roof` : chance de toucher un bâtiment ; `loot` : part des vivres et des perles emportée.
export const ENEMY_ROLES = {
  skiff: { turtle: 0.75, roof: 0.12, loot: 0.035, text: 'Pille vivres et perles s’il aborde.' },
  rammer: { turtle: 1.15, roof: 0.12, text: 'Éventre le flanc : choc lourd contre la tortue.' },
  abyssSpawn: { turtle: 1, roof: 0.34, text: 'Lent et massif : dégâts lourds, partout.' },
  glider: { turtle: 0.85, roof: 0.34, loot: 0.015, text: 'Rapide et fragile, chaparde au passage.' },
  bomber: { turtle: 0.65, roof: 1, text: 'Lâche ses charges : touche toujours un bâtiment.' },
  stormRay: { turtle: 0.8, roof: 0.5, strikes: 2, text: 'Ne vise pas : la foudre tombe au hasard, parfois deux fois.' },
};
const LOOT_LIMIT = { food: 60, pearls: 24 };

function plunder(state, share) {
  const { looted } = state.combat;
  for (const [resource, limit] of Object.entries(LOOT_LIMIT)) {
    const taken = Math.floor(Math.min(limit, state.resources[resource] * share));
    state.resources[resource] -= taken;
    looted[resource] += taken;
  }
}

// Salve du capitaine : il s'arrête, charge, puis frappe. Le Repli la renvoie, le Ressac la brise.
export const SALVO_TIME = 3.6;
const SALVO_RANGE = 0.86;
const SALVO_SHARE = 0.34;

function captainSalvo(state, enemy, economy, delta, rng) {
  if (!enemy.captain || typeof enemy.salvo === 'string' || enemy.distance > SALVO_RANGE) return false;
  if (enemy.salvo === undefined) enemy.salvo = SALVO_TIME;
  enemy.salvo -= delta;
  if (enemy.salvo > 0) return true;
  enemy.salvo = 'done';
  const name = ENEMY_TYPES[enemy.id].name;
  if (state.combat.shellTime > 0) {
    enemy.hp -= enemy.maxHp * 0.22;
    enemy.hitFlash = 0.3;
    pushMessage(state, `La carapace renvoie la salve au capitaine (${name}) !`, 'good');
  } else {
    const damage = hurtTurtle(state, economy, enemy.damage * SALVO_SHARE);
    damageRandomBuilding(state, enemy.damage * 0.5, rng);
    pushMessage(state, `Salve du capitaine : -${Math.ceil(damage)} vitalité. Le Repli l’aurait renvoyée.`, 'danger');
  }
  return true;
}

function damageRandomBuilding(state, amount, rng) {
  const candidates = state.tiles.filter((tile) => tile.building && isTileActive(state, tile.x, tile.y));
  if (!candidates.length) return;
  const tile = pick(rng, candidates);
  tile.building.hp -= amount;
  if (tile.building.hp <= 0) {
    const name = BUILDINGS[tile.building.id].name;
    removeBuildingProgress(state, tile.building);
    tile.building = null;
    state.stats.buildingsLost += 1;
    state.harmony = clamp(state.harmony - 5, 0, 100);
    pushMessage(state, `${name} a été détruit pendant le raid.`, 'danger');
  }
}

function hurtTurtle(state, economy, amount) {
  const { combat } = state;
  const damage = amount * clamp(1 - economy.armor / 650, 0.42, 1) * (combat.shellTime > 0 ? 0.3 : 1);
  state.vitality = Math.max(0, state.vitality - damage);
  combat.damageTaken += damage;
  return damage;
}

export function simulateCombat(state, delta) {
  const combat = state.combat;
  if (!combat || combat.outcome) return;
  combat.elapsed += delta;
  for (const id of Object.keys(combat.powers)) combat.powers[id] = Math.max(0, combat.powers[id] - delta);
  combat.shellTime = Math.max(0, combat.shellTime - delta);
  combat.volleyTime = Math.max(0, combat.volleyTime - delta);
  const fireSpeed = (combat.volleyTime > 0 ? 2 : 1) * (combat.shellTime > 0 ? 0.5 : 1);
  const economy = getEconomy(state);
  const rng = mulberry32((hashString(combat.id) ^ Math.floor(combat.elapsed * 1000)) >>> 0);

  combat.temporaryCooldown = Math.max(0, (combat.temporaryCooldown || 0) - delta);
  if (state.temporaryDefense > 0.5 && combat.temporaryCooldown <= 0) {
    const target = combat.enemies.filter((enemy) => enemy.hp > 0 && enemy.distance <= ARRIVAL).sort((a, b) => a.distance - b.distance)[0];
    if (target) {
      const damage = Math.max(2, state.temporaryDefense * 0.55);
      target.hp -= damage;
      target.hitFlash = 0.13;
      const center = Math.floor(MAX_GRID / 2);
      combat.projectiles.push({
        id: `p-temp-${Date.now()}-${Math.random()}`,
        fromX: center,
        fromY: center,
        targetId: target.uid,
        age: 0,
        duration: 0.28,
        heavy: true,
      });
      combat.temporaryCooldown = 1.25;
    }
  }

  for (const tile of state.tiles) {
    if (!tile.building || !isTileActive(state, tile.x, tile.y)) continue;
    const data = BUILDINGS[tile.building.id];
    if (!data?.defense || !data.targets?.length) continue;
    tile.building.cooldown = Math.max(0, (tile.building.cooldown || 0) - delta * fireSpeed);
    if (tile.building.cooldown > 0) continue;
    const target = chooseDefenseTarget(state, data, combat.enemies);
    if (!target) continue;
    const efficiency = economy.workerEfficiency * clamp(tile.building.hp / 100, 0.25, 1);
    const focused = target.uid === combat.focusId;
    const damage = data.defense * doctrineFactor(state, target.type) * (0.72 + rng() * 0.28) * efficiency * levelFactor(tile.building) * (focused ? 1.2 : 1);
    target.hp -= damage;
    target.hitFlash = 0.13;
    if (data.splash) applySplash(combat.enemies, target, damage);
    tile.building.cooldown = 1 / (data.fireRate || 1);
    combat.projectiles.push({
      id: `p-${Date.now()}-${Math.random()}`,
      fromX: tile.x,
      fromY: tile.y,
      targetId: target.uid,
      age: 0,
      duration: 0.22,
      heavy: data.splash || data.defense > 25,
    });
  }

  for (const projectile of combat.projectiles) {
    projectile.age += delta;
    if (projectile.fromId && projectile.age >= projectile.duration) hurtTurtle(state, economy, projectile.damage);
  }
  combat.projectiles = combat.projectiles.filter((projectile) => projectile.age < projectile.duration);

  for (const enemy of combat.enemies) {
    enemy.hitFlash = Math.max(0, enemy.hitFlash - delta);
    if (enemy.hp <= 0) continue;
    if (captainSalvo(state, enemy, economy, delta, rng)) continue;
    enemy.distance -= enemy.speed * delta;
    if (enemy.distance <= 0.14) {
      const role = ENEMY_ROLES[enemy.id];
      const guard = combat.shellTime > 0 ? 0.3 : 1;
      const damage = hurtTurtle(state, economy, enemy.damage * role.turtle * (1 - (enemy.spent || 0)));
      if (role.loot) plunder(state, role.loot * guard);
      combat.breaches = (combat.breaches || 0) + 1;
      enemy.breached = true;
      for (let i = role.strikes || 1; i > 0; i -= 1) if (rng() < role.roof) damageRandomBuilding(state, enemy.damage * 1.3 / (role.strikes || 1) * guard, rng);
      enemy.hp = 0;
      pushMessage(state, `${ENEMY_TYPES[enemy.id].name} frappe la carapace (-${Math.ceil(damage)} vitalité).`, 'danger');
    } else if (enemy.distance <= SHOT_RANGE && (enemy.shots || 0) < SHOT_LIMIT) {
      const { shot, reload } = ENEMY_TYPES[enemy.id];
      // Premier tir décalé selon l'angle : la flotte ne tire pas d'un seul coup.
      enemy.reload = (enemy.reload ?? reload * (0.2 + (enemy.angle % 1) * 0.6)) - delta;
      if (enemy.reload > 0) continue;
      enemy.reload = reload * (0.85 + rng() * 0.3);
      enemy.shots = (enemy.shots || 0) + SHOT_SHARE;
      enemy.spent = (enemy.spent || 0) + SHOT_SHARE;
      combat.projectiles.push({ id: `e-${Date.now()}-${Math.random()}`, fromId: enemy.uid, shot, damage: enemy.damage * SHOT_SHARE, age: 0, duration: 0.8, heavy: enemy.captain || shot === 'bomb' });
    }
  }

  const alive = combat.enemies.filter((enemy) => enemy.hp > 0);
  const defeatedThisTick = combat.enemies.filter((enemy) => enemy.hp <= 0 && !enemy.counted && !enemy.breached);
  for (const enemy of defeatedThisTick) {
    enemy.counted = true;
    combat.kills = (combat.kills || 0) + 1;
    state.stats.enemiesDefeated += 1;
    addResources(state, ENEMY_TYPES[enemy.id].reward || {});
  }
  for (const enemy of combat.enemies.filter((item) => item.breached && !item.counted)) enemy.counted = true;

  if (state.vitality <= 0) {
    combat.outcome = 'defeat';
    state.stats.raidsLost += 1;
    state.harmony = clamp(state.harmony - 16, 0, 100);
    state.vitality = Math.max(25, economy.maxVitality * 0.26);
    state.scars.count = Math.min(SCAR_LIMIT, state.scars.count + 1);
    state.resources.food = Math.max(0, state.resources.food * 0.72);
    state.resources.pearls = Math.max(0, state.resources.pearls * 0.78);
    pushMessage(state, 'La cité est submergée, mais la tortue plonge et sauve les survivants. Reconstruction nécessaire.', 'danger');
  } else if (alive.length === 0) {
    combat.outcome = 'victory';
    state.stats.raidsWon += 1;
    const killRatio = combat.enemies.length > 0 ? (combat.kills || 0) / combat.enemies.length : 1;
    const survivalFactor = 0.35 + killRatio * 0.65;
    const size = Math.min(8, combat.enemies.length);
    const reward = {
      pearls: Math.max(4, Math.round((16 + state.tier * 9 + size * 2.5) * survivalFactor)),
      spirit: Math.max(2, Math.round((8 + state.tier * 5) * survivalFactor)),
      prosperity: Math.max(3, Math.round((8 + size * 1.5) * survivalFactor)),
      growth: Math.max(1, Math.round((4 + state.tier * 2) * survivalFactor)),
    };
    addResources(state, reward);
    combat.reward = reward;
    state.harmony = clamp(state.harmony + 4, 0, 100);
    if (state.scars.mended < state.scars.count) {
      state.scars.mended += 1;
      pushMessage(state, 'Une fissure de la carapace se referme, veinée d’essence dorée.', 'good');
    }
    const breachText = combat.breaches ? `, ${combat.breaches} ont atteint la carapace` : '';
    pushMessage(state, `Raid terminé : ${combat.kills || 0} ${(combat.kills || 0) > 1 ? 'ennemis neutralisés' : 'ennemi neutralisé'}${breachText}.`, 'legend');
    if (combat.sourceNodeId) {
      const node = state.worldNodes.find((item) => item.id === combat.sourceNodeId);
      if (node) {
        node.power = Math.max(0, node.power - 14 - state.tier * 5);
        if (node.power <= 0) {
          node.defeated = true;
          node.relation = -20;
        }
      }
    }
    updateQuestProgress(state);
  }
  // Le combat s'arrête : aucun tir ne reste figé en l'air.
  if (combat.outcome) combat.projectiles = [];
}

// Nombre de fissures que la carapace peut montrer.
export const SCAR_LIMIT = 6;

export function closeCombat(state) {
  if (!state.combat?.outcome) return false;
  state.combat = null;
  // Un archipel sans ennemi déclaré n'envoie que des Sans-Port, plus rares.
  const truce = state.worldNodes.some((node) => node.discovered && raider(node)) ? 1 : 1.15;
  state.nextRaidIn = (Math.max(85, 145 - state.tier * 8) + Math.random() * 70) * truce * regionOf(state).raidPace;
  return true;
}

const raider = (node) => !node.defeated && relationTier(node.relation) === 'hostile';

function worldActionUnavailable(state) {
  if (state.event) return 'Résolvez l’événement en cours avant d’agir dans l’archipel.';
  if (state.pendingRaid) return 'Une menace approche : les équipages doivent défendre la cité.';
  if (state.combat) return 'Les équipages sont mobilisés par le raid en cours.';
  return null;
}

function worldAccessUnavailable(state, mode) {
  if (mode === 'air' && countBuildings(state, 'skyDock') + countBuildings(state, 'aerie') <= 0) {
    return 'Une infrastructure aérienne est nécessaire pour atteindre ce monde.';
  }
  if (mode === 'sea' && countBuildings(state, 'harbor') <= 0) {
    return 'Un port est nécessaire pour atteindre ce monde.';
  }
  return null;
}

function nodeCooldownUnavailable(node) {
  const remaining = Math.max(0, Number(node.cooldown) || 0);
  return remaining > 0 ? `Ce monde sera de nouveau disponible dans ${Math.ceil(remaining)} s.` : null;
}

function setNodeCooldown(node, action, seconds = null) {
  const base = Number.isFinite(seconds) ? seconds : WORLD_ACTION_COOLDOWNS[action] || 0;
  node.cooldown = Math.max(Number(node.cooldown) || 0, base);
}

export function relationTier(value) {
  const score = Number(value) || 0;
  if (score >= 60) return 'federated';
  if (score >= 25) return 'allied';
  if (score >= 0) return 'neutral';
  if (score >= -44) return 'wary';
  return 'hostile';
}

export function tradeBonusForRelation(value) {
  const tier = relationTier(value);
  if (tier === 'federated') return 1.3;
  if (tier === 'allied') return 1.15;
  return 1;
}

export const FEDERATED_TRADE_COOLDOWN = 16;

function explorationReward(node, firstExploration) {
  if (node.kind === 'island') {
    return firstExploration
      ? { wood: 36, stone: 32, spirit: 14, growth: 9 }
      : { wood: 9, stone: 8, spirit: 3, growth: 2 };
  }
  return firstExploration
    ? { pearls: 14, spirit: 12, prosperity: 8 }
    : { pearls: 4, spirit: 3, prosperity: 2 };
}

export function tradeWithNode(state, nodeId) {
  const node = state.worldNodes.find((item) => item.id === nodeId && item.discovered && !item.defeated);
  if (!node) return { ok: false, reason: 'Monde inaccessible.' };
  const unavailable = worldActionUnavailable(state) || worldAccessUnavailable(state, node.altitude) || nodeCooldownUnavailable(node);
  if (unavailable) return { ok: false, reason: unavailable };
  if (node.relation <= -25) return { ok: false, reason: 'Cette faction refuse le commerce.' };
  const cost = node.preferred === 'spirit' ? { spirit: 12 } : { food: 24 };
  if (!spendResources(state, cost)) return { ok: false, reason: 'Ressources insuffisantes pour l’échange.' };
  const baseReward = node.kind === 'crab' ? { stone: 34, parts: 5 } : node.kind === 'manta' ? { pearls: 22, spirit: 9 } : { wood: 26, stone: 18, pearls: 12 };
  const tier = relationTier(node.relation);
  // La mer d'huile ouvre les routes : les échanges y rapportent un peu plus.
  const bonus = tradeBonusForRelation(node.relation) + (state.weather === 'Mer d’huile' ? 0.1 : 0);
  const reward = bonus > 1
    ? Object.fromEntries(Object.entries(baseReward).map(([key, value]) => [key, Math.round(value * bonus)]))
    : baseReward;
  addResources(state, reward);
  const firstVisit = !node.visited;
  node.relation = clamp(node.relation + 7, -100, 100);
  node.tradeCount = (Number(node.tradeCount) || 0) + 1;
  node.visited = true;
  setNodeCooldown(node, 'trade', tier === 'federated' ? FEDERATED_TRADE_COOLDOWN : null);
  state.stats.trades += 1;
  if (firstVisit) state.stats.worldsVisited += 1;
  pushMessage(state, tier === 'federated'
    ? `Échange conclu avec ${node.name}. Route permanente : butin +${Math.round(bonus * 100 - 100)} %.`
    : tier === 'allied'
      ? `Échange conclu avec ${node.name}. Allié : butin +${Math.round(bonus * 100 - 100)} %.`
      : `Échange conclu avec ${node.name}.${bonus > 1 ? ' Mer d’huile : butin +10 %.' : ''}`, 'good');
  return { ok: true, reward, bonus };
}

export function exploreNode(state, nodeId) {
  const node = state.worldNodes.find((item) => item.id === nodeId && item.discovered && !item.defeated);
  if (!node) return { ok: false, reason: 'Monde inaccessible.' };
  const unavailable = worldActionUnavailable(state) || worldAccessUnavailable(state, node.altitude) || nodeCooldownUnavailable(node);
  if (unavailable) return { ok: false, reason: unavailable };
  const cost = { food: 18 };
  if (!spendResources(state, cost)) return { ok: false, reason: 'Il faut 18 vivres.' };
  const firstVisit = !node.visited;
  const firstExploration = !node.explored;
  node.visited = true;
  node.explored = true;
  node.explorationCount = (Number(node.explorationCount) || 0) + 1;
  setNodeCooldown(node, 'explore');
  node.relation = clamp(node.relation + (node.relation >= 0 ? 4 : -2), -100, 100);
  const reward = explorationReward(node, firstExploration);
  addResources(state, reward);
  if (firstVisit) state.stats.worldsVisited += 1;
  if (firstExploration) {
    const undiscovered = state.worldNodes.find((item) => !item.discovered);
    if (undiscovered) undiscovered.discovered = true;
  }
  pushMessage(state, firstExploration ? `Mission d’approche réussie autour de ${node.name}.` : `Nouvelle reconnaissance autour de ${node.name}.`, 'good');
  return { ok: true, reward, firstExploration };
}

export function attackNode(state, nodeId) {
  const node = state.worldNodes.find((item) => item.id === nodeId && item.discovered && !item.defeated);
  if (!node) return { ok: false, reason: 'Cible inaccessible.' };
  const desired = node.altitude === 'air' ? 'air' : 'sea';
  const unavailable = worldActionUnavailable(state) || worldAccessUnavailable(state, desired) || nodeCooldownUnavailable(node);
  if (unavailable) return { ok: false, reason: unavailable };
  const cost = { food: 26, pearls: 6 };
  if (!canAfford(state, cost)) return { ok: false, reason: 'Ressources insuffisantes pour lancer l’assaut.' };
  const raid = startRaid(state, desired, node);
  if (!raid.ok) return raid;
  spendResources(state, cost);
  node.relation = clamp(node.relation - 28, -100, 100);
  setNodeCooldown(node, 'attack');
  return raid;
}

export function simulateSecond(state, delta) {
  if (state.paused) return;
  const scaled = delta * state.gameSpeed;
  state.totalSeconds += scaled;
  state.updatedAt = Date.now();
  state.dayProgress += scaled / 72;
  while (state.dayProgress >= 1) {
    state.dayProgress -= 1;
    state.day += 1;
    const weatherRng = mulberry32((state.seed ^ Math.imul(state.day, 2654435761)) >>> 0);
    state.weather = pick(weatherRng, ['Clair', 'Clair', 'Pluie nourricière', 'Brume nacrée', 'Vents hauts', 'Mer d’huile', 'Orage lointain', ...regionOf(state).weather, ...regionOf(state).weather]);
    state.growth += 1.3 + state.tier * 0.35;
    state.prosperity += 0.6 + state.tier * 0.2;
    state.stats.totalProsperityEarned += 0.6 + state.tier * 0.2;
    pushMessage(state, `Aube du jour ${state.day}.`, 'info');
  }

  const economy = getEconomy(state);
  for (const resource of ['wood', 'stone', 'food', 'spirit', 'pearls', 'parts']) {
    state.resources[resource] = Math.max(0, state.resources[resource] + (economy.net[resource] || 0) * scaled);
  }
  state.growth += (0.018 + (economy.production.growth || 0)) * scaled * (state.satiety / 100) * (state.harmony / 100);
  state.satiety = clamp(state.satiety - 0.012 * scaled * (1 + state.tier * 0.08), 0, 100);

  const foodSecurity = state.resources.food / Math.max(1, state.population * 5);
  const overcrowding = Math.max(0, state.population - economy.housing);
  const harmonyTarget = clamp(55 + economy.harmonyBonus * 0.35 + Math.min(12, foodSecurity * 3) - overcrowding * 4, 12, 92);
  state.harmony += (harmonyTarget - state.harmony) * 0.0025 * scaled;

  if (state.resources.food <= 0.1) {
    state.harmony = clamp(state.harmony - 0.08 * scaled, 0, 100);
    state.population = Math.max(1, state.population - 0.006 * scaled);
  } else if (state.population < economy.housing && state.harmony > 35 && foodSecurity > 1.2) {
    const growthRate = 0.010 + countBuildings(state, 'home') * 0.0014;
    state.population = Math.min(economy.housing, state.population + growthRate * scaled * (state.harmony / 70));
  }

  if (state.satiety < 18) {
    state.vitality = Math.max(0, state.vitality - 0.025 * scaled);
    state.harmony = clamp(state.harmony - 0.02 * scaled, 0, 100);
  } else if (!state.combat) {
    state.vitality = clamp(state.vitality + (0.012 + (economy.production.vitality || 0)) * scaled, 0, economy.maxVitality);
  }

  for (const expedition of state.expeditions) expedition.remaining -= scaled;
  const completed = state.expeditions.filter((expedition) => expedition.remaining <= 0);
  state.expeditions = state.expeditions.filter((expedition) => expedition.remaining > 0);
  for (const expedition of completed) completeExpedition(state, expedition);

  for (const node of state.worldNodes) node.cooldown = Math.max(0, (Number(node.cooldown) || 0) - scaled);
  state.temporaryDefense = Math.max(0, state.temporaryDefense - 0.018 * scaled);

  if (state.combat) {
    simulateCombat(state, scaled);
  } else {
    if (!state.pendingRaid) advanceVoyage(state, scaled);
    state.nextEventIn -= scaled;
    state.nextRaidIn -= scaled;
    if (!triggerSilenceEvent(state) && state.nextEventIn <= 0) triggerRandomEvent(state);
    if (state.nextRaidIn <= 0 && !state.event) {
      const { raid } = regionOf(state);
      const type = raid && Math.random() < 0.6 ? raid : Math.random() > 0.5 ? 'sea' : 'air';
      // Un monde hostile envoie ses pillards ; sans ennemi déclaré, ce sont les Sans-Port.
      const sender = state.worldNodes.find((node) => node.discovered && raider(node) && node.altitude === type);
      state.pendingRaid = { type, countdown: 12 };
      state.nextRaidIn = 9999;
      pushMessage(state, `${sender ? `${sender.name} envoie ses pillards` : 'Des voiles Sans-Port approchent'}. Impact dans quelques instants.`, 'warn');
    }
    if (state.pendingRaid) {
      state.pendingRaid.countdown -= scaled;
      if (state.pendingRaid.countdown <= 0) startRaid(state, state.pendingRaid.type);
    }
  }

  updateQuestProgress(state);
}

export function formatReward(reward) {
  return Object.entries(reward || {}).map(([key, value]) => `${key}:${Math.round(value)}`).join(', ');
}

export function saveGame(state, auto = false) {
  try {
    const keys = profileKeys(getActiveProfile());
    const key = auto ? keys.auto : keys.save;
    const snapshot = structuredClone(state);
    const savedAt = Math.max(Date.now(), (Number(state.savedAt) || 0) + 1);
    snapshot.savedAt = savedAt;
    snapshot.updatedAt = savedAt;
    snapshot.paused = false;
    snapshot.event = null;
    localStorage.setItem(key, JSON.stringify(snapshot));
    if (!auto) localStorage.setItem(keys.auto, JSON.stringify(snapshot));
    state.savedAt = savedAt;
    state.updatedAt = savedAt;
    return true;
  } catch (error) {
    console.error('Save failed', error);
    return false;
  }
}

export function hasSave(profile = getActiveProfile()) {
  try {
    const keys = profileKeys(profile);
    return [keys.save, keys.auto].some((key) => {
      try {
        const raw = localStorage.getItem(key);
        return raw ? isRecognizableSave(JSON.parse(raw)) : false;
      } catch {
        return false;
      }
    });
  } catch {
    return false;
  }
}

function isRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function sanitizedNumber(value, fallback, min = -Infinity, max = Infinity, integer = false) {
  if (value === null || value === '' || typeof value === 'boolean') return fallback;
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  const bounded = Math.max(min, Math.min(max, number));
  return integer ? Math.floor(bounded) : bounded;
}

function sanitizedText(value, fallback, maxLength) {
  if (typeof value !== 'string') return fallback;
  const text = value.trim().slice(0, maxLength);
  return text || fallback;
}

function sanitizedNumericObject(value, defaults, min = 0, max = 1_000_000_000_000) {
  const source = isRecord(value) ? value : {};
  return Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => [
    key,
    sanitizedNumber(source[key], fallback, min, max),
  ]));
}

function sanitizedProgressContribution(value, buildingId) {
  const fallback = buildingProgressContribution(buildingId);
  if (!isRecord(value)) return fallback;
  return {
    prosperity: sanitizedNumber(value.prosperity, fallback.prosperity, 0, 1_000_000),
    growth: sanitizedNumber(value.growth, fallback.growth, 0, 1_000_000),
  };
}

function sanitizedBuilding(value) {
  if (!isRecord(value) || typeof value.id !== 'string' || !BUILDINGS[value.id]) return null;
  const hp = sanitizedNumber(value.hp, 100, 0, 100);
  if (hp <= 0) return null;
  return {
    id: value.id,
    level: sanitizedNumber(value.level, 1, 1, MAX_BUILDING_LEVEL, true),
    hp,
    cooldown: sanitizedNumber(value.cooldown, 0, 0, 10_000),
    progressContribution: sanitizedProgressContribution(value.progressContribution, value.id),
  };
}

function sanitizedTiles(value, defaults) {
  const source = Array.isArray(value) && value.length === MAX_GRID * MAX_GRID ? value : null;
  return defaults.map((fallback, index) => {
    const loadedTile = source && isRecord(source[index]) ? source[index] : null;
    const terrain = loadedTile && typeof loadedTile.terrain === 'string' && TERRAIN[loadedTile.terrain]
      ? loadedTile.terrain
      : fallback.terrain;
    const hasBuilding = loadedTile && Object.prototype.hasOwnProperty.call(loadedTile, 'building');
    const building = sanitizedBuilding(hasBuilding ? loadedTile.building : fallback.building);
    return {
      x: fallback.x,
      y: fallback.y,
      terrain,
      building,
      damage: sanitizedNumber(loadedTile?.damage, fallback.damage || 0, 0, 100),
    };
  });
}

function sanitizedWorldNodes(value, defaults) {
  const source = Array.isArray(value) ? value : [];
  const validKinds = new Set(WORLD_NODE_ARCHETYPES.map((item) => item.kind));
  const usedIds = new Set();
  return defaults.map((fallback, index) => {
    const loadedNode = isRecord(source[index]) ? source[index] : {};
    let id = sanitizedText(loadedNode.id, fallback.id, 96);
    if (usedIds.has(id)) id = fallback.id;
    if (usedIds.has(id)) id = `${fallback.id}-${index}`;
    usedIds.add(id);
    const explored = typeof loadedNode.explored === 'boolean' ? loadedNode.explored : Boolean(loadedNode.visited);
    return {
      id,
      kind: typeof loadedNode.kind === 'string' && validKinds.has(loadedNode.kind) ? loadedNode.kind : fallback.kind,
      name: sanitizedText(loadedNode.name, fallback.name, 64),
      faction: sanitizedText(loadedNode.faction, fallback.faction, 96),
      description: sanitizedText(loadedNode.description, fallback.description, 320),
      preferred: sanitizedText(loadedNode.preferred, fallback.preferred, 32),
      relation: sanitizedNumber(loadedNode.relation, fallback.relation, -100, 100),
      power: sanitizedNumber(loadedNode.power, fallback.power, 0, 150),
      angle: sanitizedNumber(loadedNode.angle, fallback.angle, -Math.PI * 4, Math.PI * 4),
      distance: sanitizedNumber(loadedNode.distance, fallback.distance, 0.1, 1),
      altitude: loadedNode.altitude === 'air' || loadedNode.altitude === 'sea' ? loadedNode.altitude : fallback.altitude,
      discovered: typeof loadedNode.discovered === 'boolean' ? loadedNode.discovered : fallback.discovered,
      visited: (typeof loadedNode.visited === 'boolean' ? loadedNode.visited : fallback.visited) || explored,
      explored,
      explorationCount: sanitizedNumber(loadedNode.explorationCount, explored ? 1 : 0, 0, 1_000_000, true),
      defeated: typeof loadedNode.defeated === 'boolean' ? loadedNode.defeated : fallback.defeated,
      cooldown: sanitizedNumber(loadedNode.cooldown, 0, 0, 10_000),
      tradeCount: sanitizedNumber(loadedNode.tradeCount, 0, 0, 1_000_000, true),
    };
  });
}

function sanitizedMessages(value, defaults) {
  if (!Array.isArray(value)) return defaults;
  const tones = new Set(['info', 'good', 'warn', 'danger', 'legend']);
  return value.filter(isRecord).filter((message) => typeof message.text === 'string').slice(0, 24).map((message, index) => ({
    id: sanitizedText(message.id, `restored-message-${index}`, 128),
    text: message.text.trim().slice(0, 500),
    tone: tones.has(message.tone) ? message.tone : 'info',
    at: sanitizedNumber(message.at, 0, 0, 1_000_000_000),
  })).filter((message) => message.text);
}

function sanitizedStringArray(value, validIds, maxLength = 256) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id) => typeof id === 'string' && validIds.has(id)))].slice(0, maxLength);
}

// Chaque événement résolu garde son identifiant et son choix (index ou identifiant
// nommé, comme celui des issues du Long Silence).
function sanitizedResolvedEvents(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).map((entry) => {
    if (typeof entry.id !== 'string' || !entry.id.trim()) return null;
    const namedChoices = new Set(SILENCE_EVENT.choices.map((option) => option.id));
    const choice = typeof entry.choice === 'string'
      ? (namedChoices.has(entry.choice) ? entry.choice : null)
      : Number.isInteger(entry.choice) ? entry.choice : null;
    return { id: entry.id.trim().slice(0, 40), choice };
  }).filter(Boolean).slice(-40);
}

function sanitizedExpeditions(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).map((expedition, index) => {
    const data = EXPEDITIONS.find((item) => item.id === expedition.dataId);
    if (!data) return null;
    const total = sanitizedNumber(expedition.total, data.duration, 0.1, 100_000);
    return {
      id: sanitizedText(expedition.id, `${data.id}-restored-${index}`, 128),
      dataId: data.id,
      remaining: sanitizedNumber(expedition.remaining, total, 0, total),
      total,
      danger: sanitizedNumber(expedition.danger, data.danger, 0, 1),
    };
  }).filter(Boolean).slice(0, 3);
}

function sanitizedReward(value) {
  const validIds = new Set(['wood', 'stone', 'food', 'spirit', 'pearls', 'parts', 'prosperity', 'growth', 'harmony', 'vitality']);
  if (!isRecord(value)) return {};
  return Object.fromEntries(Object.entries(value)
    .filter(([key]) => validIds.has(key))
    .map(([key, amount]) => [key, sanitizedNumber(amount, 0, 0, 1_000_000)]));
}

function sanitizedCombat(value) {
  if (!isRecord(value)) return null;
  const outcome = value.outcome === 'victory' || value.outcome === 'defeat' ? value.outcome : null;
  const enemies = (Array.isArray(value.enemies) ? value.enemies : []).filter(isRecord).map((enemy, index) => {
    const base = typeof enemy.id === 'string' ? ENEMY_TYPES[enemy.id] : null;
    if (!base) return null;
    const maxHp = sanitizedNumber(enemy.maxHp, base.hp, 1, 1_000_000);
    return {
      uid: sanitizedText(enemy.uid, `restored-enemy-${index}`, 128),
      id: enemy.id,
      type: base.type,
      hp: sanitizedNumber(enemy.hp, maxHp, 0, maxHp),
      maxHp,
      speed: sanitizedNumber(enemy.speed, base.speed, 0, 1),
      damage: sanitizedNumber(enemy.damage, base.damage, 0, 1_000_000),
      angle: sanitizedNumber(enemy.angle, 0, -Math.PI * 4, Math.PI * 4),
      distance: sanitizedNumber(enemy.distance, 1.2, -1, 3),
      laneOffset: sanitizedNumber(enemy.laneOffset, 0, -1, 1),
      hitFlash: sanitizedNumber(enemy.hitFlash, 0, 0, 1),
      counted: enemy.counted === true,
      breached: enemy.breached === true,
      captain: enemy.captain === true,
      spent: sanitizedNumber(enemy.spent, 0, 0, SHOT_LIMIT + SHOT_SHARE),
      shots: sanitizedNumber(enemy.shots, 0, 0, SHOT_LIMIT + SHOT_SHARE),
      salvo: enemy.salvo === 'done' || enemy.salvo === 'broken' ? enemy.salvo : sanitizedNumber(enemy.salvo, undefined, 0.01, SALVO_TIME),
      ...(Number.isFinite(enemy.reload) ? { reload: sanitizedNumber(enemy.reload, 0, 0, 10) } : {}),
    };
  }).filter(Boolean).slice(0, 18);
  if (!enemies.length && !outcome) return null;
  const projectiles = (Array.isArray(value.projectiles) ? value.projectiles : []).filter(isRecord).map((projectile, index) => {
    const duration = sanitizedNumber(projectile.duration, 0.25, 0.01, 10);
    return {
      id: sanitizedText(projectile.id, `restored-projectile-${index}`, 128),
      fromX: sanitizedNumber(projectile.fromX, Math.floor(MAX_GRID / 2), 0, MAX_GRID - 1, true),
      fromY: sanitizedNumber(projectile.fromY, Math.floor(MAX_GRID / 2), 0, MAX_GRID - 1, true),
      targetId: sanitizedText(projectile.targetId, '', 128),
      age: sanitizedNumber(projectile.age, 0, 0, duration),
      duration,
      heavy: projectile.heavy === true,
    };
  }).filter((projectile) => projectile.targetId).slice(0, 100);
  return {
    id: sanitizedText(value.id, `restored-raid-${Date.now()}`, 128),
    type: value.type === 'air' || value.type === 'sea' ? value.type : enemies[0]?.type || 'sea',
    enemies,
    projectiles,
    elapsed: sanitizedNumber(value.elapsed, 0, 0, 1_000_000),
    sourceNodeId: typeof value.sourceNodeId === 'string' ? value.sourceNodeId.slice(0, 96) : null,
    outcome,
    reward: sanitizedReward(value.reward),
    damageTaken: sanitizedNumber(value.damageTaken, 0, 0, 1_000_000_000),
    breaches: sanitizedNumber(value.breaches, 0, 0, 1_000_000, true),
    kills: sanitizedNumber(value.kills, 0, 0, 1_000_000, true),
    looted: { food: sanitizedNumber(value.looted?.food, 0, 0, 1_000_000, true), pearls: sanitizedNumber(value.looted?.pearls, 0, 0, 1_000_000, true) },
    temporaryCooldown: sanitizedNumber(value.temporaryCooldown, 0, 0, 10_000),
    focusId: typeof value.focusId === 'string' ? value.focusId.slice(0, 128) : null,
    powers: Object.fromEntries(Object.entries(COMBAT_POWERS)
      .map(([id, power]) => [id, sanitizedNumber(value.powers?.[id], 0, 0, power.cooldown)])),
    shellTime: sanitizedNumber(value.shellTime, 0, 0, COMBAT_POWERS.shell.duration),
    volleyTime: sanitizedNumber(value.volleyTime, 0, 0, COMBAT_POWERS.volley.duration),
  };
}

function isRecognizableSave(value) {
  if (!isRecord(value) || !isRecord(value.resources) || !Array.isArray(value.tiles) || ![MAX_GRID ** 2, LEGACY_GRID ** 2].includes(value.tiles.length)) return false;
  return sanitizedNumber(value.seed, null, 0, 2_000_000_000, true) !== null;
}

function sanitizedSettings(value, defaults) {
  const source = isRecord(value) ? value : {};
  const textScale = Number(source.textScale);
  return {
    reduceMotion: source.reduceMotion === true,
    graphics: ['auto', 'high', 'light'].includes(source.graphics) ? source.graphics : defaults.graphics,
    textScale: TEXT_SCALES.includes(textScale) ? textScale : defaults.textScale,
    highContrast: source.highContrast === true,
    soundVolume: sanitizedNumber(source.soundVolume, defaults.soundVolume, 0, 1),
    ambientVolume: sanitizedNumber(source.ambientVolume, defaults.ambientVolume, 0, 1),
    musicVolume: sanitizedNumber(source.musicVolume, defaults.musicVolume, 0, 1),
    confirmDestructive: source.confirmDestructive !== false,
  };
}

function recentered(loaded) {
  if (!Array.isArray(loaded.tiles) || loaded.tiles.length !== LEGACY_GRID ** 2) return loaded;
  const tiles = Array(MAX_GRID ** 2).fill(null);
  loaded.tiles.forEach((tile, index) => {
    const x = index % LEGACY_GRID + LEGACY_OFFSET;
    const y = Math.floor(index / LEGACY_GRID) + LEGACY_OFFSET;
    tiles[y * MAX_GRID + x] = tile;
  });
  // Les tirs en vol repartiront d'eux-mêmes ; leurs coordonnées visaient l'ancienne grille.
  return { ...loaded, tiles, combat: isRecord(loaded.combat) ? { ...loaded.combat, projectiles: [] } : loaded.combat };
}

export function hydrateGame(source, announce = true) {
  if (!isRecord(source)) return null;
  const loaded = recentered(source);
  const defaults = createGame({
    seed: sanitizedNumber(loaded.seed, undefined, 0, 2_000_000_000, true),
    cityName: typeof loaded.cityName === 'string' ? loaded.cityName : undefined,
    turtleName: typeof loaded.turtleName === 'string' ? loaded.turtleName : undefined,
    difficulty: ['conte', 'voyage', 'tempete'].includes(loaded.difficulty) ? loaded.difficulty : 'voyage',
  });
  const state = { ...defaults, ...loaded };
  state.seed = defaults.seed;
  state.cityName = sanitizedText(loaded.cityName, defaults.cityName, 32);
  state.turtleName = sanitizedText(loaded.turtleName, defaults.turtleName, 28);
  state.difficulty = defaults.difficulty;
  state.difficultyData = defaults.difficultyData;
  state.createdAt = sanitizedNumber(loaded.createdAt, defaults.createdAt, 0, Number.MAX_SAFE_INTEGER);
  state.updatedAt = sanitizedNumber(loaded.updatedAt, state.createdAt, 0, Number.MAX_SAFE_INTEGER);
  state.savedAt = sanitizedNumber(loaded.savedAt, 0, 0, Number.MAX_SAFE_INTEGER);
  state.tier = sanitizedNumber(loaded.tier, defaults.tier, 0, TIERS.length - 1, true);
  state.resources = sanitizedNumericObject(loaded.resources, defaults.resources);
  state.population = sanitizedNumber(loaded.population, defaults.population, 1, TIERS[state.tier].populationCap);
  state.prosperity = sanitizedNumber(loaded.prosperity, defaults.prosperity, 0, 1_000_000_000_000);
  state.growth = sanitizedNumber(loaded.growth, defaults.growth, 0, 1_000_000_000_000);
  state.harmony = sanitizedNumber(loaded.harmony, defaults.harmony, 0, 100);
  state.satiety = sanitizedNumber(loaded.satiety, defaults.satiety, 0, 100);
  state.day = sanitizedNumber(loaded.day, defaults.day, 1, 1_000_000_000, true);
  state.dayProgress = sanitizedNumber(loaded.dayProgress, defaults.dayProgress, 0, 0.999999);
  state.totalSeconds = sanitizedNumber(loaded.totalSeconds, defaults.totalSeconds, 0, 100_000_000_000);
  state.gameSpeed = [1, 2, 4].includes(loaded.gameSpeed) ? loaded.gameSpeed : 1;
  state.weather = ['Clair', 'Pluie nourricière', 'Brume nacrée', 'Vents hauts', 'Mer d’huile', 'Orage lointain'].includes(loaded.weather)
    ? loaded.weather
    : defaults.weather;
  state.tiles = sanitizedTiles(loaded.tiles, defaults.tiles);
  state.worldNodes = sanitizedWorldNodes(loaded.worldNodes, defaults.worldNodes);
  state.messages = sanitizedMessages(loaded.messages, defaults.messages);
  state.stats = sanitizedNumericObject(loaded.stats, defaults.stats);
  state.questProgress = sanitizedNumericObject(loaded.questProgress, defaults.questProgress);
  const questIds = new Set(QUESTS.map((quest) => quest.id));
  state.claimedQuests = sanitizedStringArray(loaded.claimedQuests, questIds);
  state.completedQuests = [...new Set([
    ...sanitizedStringArray(loaded.completedQuests, questIds),
    ...state.claimedQuests,
  ])];
  const sideQuestIds = new Set(SIDE_QUESTS.map((quest) => quest.id));
  state.claimedSideQuests = sanitizedStringArray(loaded.claimedSideQuests, sideQuestIds);
  state.completedSideQuests = [...new Set([
    ...sanitizedStringArray(loaded.completedSideQuests, sideQuestIds),
    ...state.claimedSideQuests,
  ])];
  state.seenDialogues = sanitizedStringArray(loaded.seenDialogues, DIALOGUE_IDS);
  state.resolvedEvents = sanitizedResolvedEvents(loaded.resolvedEvents);
  state.achievements = sanitizedStringArray(loaded.achievements, ACHIEVEMENT_IDS);
  state.expeditions = sanitizedExpeditions(loaded.expeditions);
  state.combat = sanitizedCombat(loaded.combat);
  state.pendingRaid = isRecord(loaded.pendingRaid) && (loaded.pendingRaid.type === 'air' || loaded.pendingRaid.type === 'sea')
    ? {
      type: loaded.pendingRaid.type,
      countdown: sanitizedNumber(loaded.pendingRaid.countdown, 12, 0.1, 10_000),
    }
    : null;
  if (state.combat) state.pendingRaid = null;
  state.temporaryDefense = sanitizedNumber(loaded.temporaryDefense, defaults.temporaryDefense, 0, 1_000_000);
  state.nextEventIn = sanitizedNumber(loaded.nextEventIn, defaults.nextEventIn, 0, 10_000_000);
  state.nextRaidIn = sanitizedNumber(loaded.nextRaidIn, defaults.nextRaidIn, 0, 10_000_000);
  state.tutorialStep = sanitizedNumber(loaded.tutorialStep, defaults.tutorialStep, 0, 1_000_000, true);
  state.settings = sanitizedSettings(loaded.settings, defaults.settings);
  state.selectedWorldNodeId = typeof loaded.selectedWorldNodeId === 'string'
    && state.worldNodes.some((node) => node.id === loaded.selectedWorldNodeId)
    ? loaded.selectedWorldNodeId
    : null;
  state.paused = false;
  state.event = null;
  state.voyage = sanitizedVoyage(loaded.voyage);
  state.doctrine = Object.hasOwn(DOCTRINES, String(loaded.doctrine)) ? loaded.doctrine : null;
  const scars = sanitizedNumber(loaded.scars?.count, 0, 0, SCAR_LIMIT, true);
  state.scars = { count: scars, mended: sanitizedNumber(loaded.scars?.mended, 0, 0, scars, true) };
  state.greetedOn = sanitizedNumber(loaded.greetedOn, 0, 0, state.day, true);
  state.silence = ['end', 'lull', 'release'].includes(loaded.silence) ? loaded.silence : null;
  state.vitality = sanitizedNumber(loaded.vitality, defaults.vitality, 0, getEconomy(state).maxVitality);
  state.version = GAME_VERSION;
  if (announce) pushMessage(state, 'Sauvegarde chargée.', 'good');
  updateQuestProgress(state);
  return state;
}

export function loadGame() {
  try {
    const keys = profileKeys(getActiveProfile());
    const candidates = [keys.save, keys.auto].map((key, index) => {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const snapshot = JSON.parse(raw);
        if (!isRecognizableSave(snapshot)) return null;
        const freshness = sanitizedNumber(snapshot.savedAt, 0, 0, Number.MAX_SAFE_INTEGER)
          || sanitizedNumber(snapshot.updatedAt, 0, 0, Number.MAX_SAFE_INTEGER)
          || sanitizedNumber(snapshot.createdAt, 0, 0, Number.MAX_SAFE_INTEGER);
        return { snapshot, freshness, index };
      } catch {
        return null;
      }
    }).filter(Boolean).sort((a, b) => b.freshness - a.freshness || a.index - b.index);

    for (const candidate of candidates) {
      try {
        const hydrated = hydrateGame(candidate.snapshot, true);
        if (hydrated) return hydrated;
      } catch {
        // Try the other local snapshot when one save is malformed.
      }
    }
    return null;
  } catch (error) {
    console.error('Load failed', error);
    return null;
  }
}

export function deleteSave(profile = getActiveProfile()) {
  try {
    const keys = profileKeys(profile);
    localStorage.removeItem(keys.save);
    localStorage.removeItem(keys.auto);
  } catch {
    // Ignore unavailable storage.
  }
}
