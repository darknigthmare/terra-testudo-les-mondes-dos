import { QUESTS } from './data.js';
import { buildCodex } from './codex.js';

// Vingt-deux succès de voyage : jalons de campagne, exploits de défense,
// découvertes et fins. Chaque succès lit l'état réel de la partie ; une fois
// atteint, il rejoint `state.achievements` et ne revient plus.
const WONDER_IDS = ['citadel', 'grandSanctuary', 'worldGate'];

function countBuildings(state, buildingId = null) {
  return (state?.tiles || []).filter((tile) => tile.building && (!buildingId || tile.building.id === buildingId)).length;
}

function alliedWorlds(state) {
  return (state?.worldNodes || []).filter((node) => !node.defeated && node.relation >= 25).length;
}

function defeatedWorlds(state) {
  return (state?.worldNodes || []).filter((node) => node.defeated).length;
}

function bestRelation(state) {
  const met = (state?.worldNodes || []).filter((node) => !node.defeated && (node.visited || node.explored));
  return met.reduce((best, node) => Math.max(best, Math.round(Number(node.relation) || 0)), 0);
}

export const ACHIEVEMENTS = [
  {
    id: 'nomad', title: 'Premier éveil', text: 'Faire grandir la tortue jusqu’au rang Tortue nomade.',
    icon: ['quest', 'tier'], target: 1, value: (state) => state.tier,
  },
  {
    id: 'citadel', title: 'La ville prend racine', text: 'Atteindre le rang Tortue-citadelle.',
    icon: ['quest', 'tier'], target: 2, value: (state) => state.tier,
  },
  {
    id: 'ancient', title: 'Une région vivante', text: 'Atteindre le rang Tortue ancienne.',
    icon: ['quest', 'tier'], target: 3, value: (state) => state.tier,
  },
  {
    id: 'elder', title: 'Porteuse d’un royaume', text: 'Devenir une Tortue-monde elder.',
    icon: ['goal', 'elder'], target: 4, value: (state) => state.tier,
  },
  {
    id: 'gestures', title: 'Les quinze gestes fondateurs', text: 'Accomplir les quinze quêtes de la campagne.',
    icon: ['quest', 'victory'], target: QUESTS.length,
    value: (state) => QUESTS.filter((quest) => (state.completedQuests || []).includes(quest.id)).length,
  },
  {
    id: 'firstWatch', title: 'Vigie attentive', text: 'Remporter un premier raid.',
    icon: ['quest', 'victory'], target: 1, value: (state) => state.stats?.raidsWon || 0,
  },
  {
    id: 'bastion', title: 'Carapace imprenable', text: 'Remporter cinq raids.',
    icon: ['goal', 'raids'], target: 5, value: (state) => state.stats?.raidsWon || 0,
  },
  {
    id: 'huntress', title: 'Gardienne de l’archipel', text: 'Vaincre trente ennemis sous les traits de la cité.',
    icon: ['goal', 'enemies'], target: 30, value: (state) => state.stats?.enemiesDefeated || 0,
  },
  {
    id: 'sailor', title: 'Maître des courants', text: 'Ramener huit expéditions.',
    icon: ['goal', 'expeditions'], target: 8, value: (state) => state.stats?.expeditionsCompleted || 0,
  },
  {
    id: 'merchant', title: 'Le sel ne ment jamais', text: 'Conclure dix échanges avec les peuples de l’archipel.',
    icon: ['goal', 'allies'], target: 10, value: (state) => state.stats?.trades || 0,
  },
  {
    id: 'cartographer', title: 'Les neuf mondes', text: 'Approcher les neuf créatures-mondes de l’archipel.',
    icon: ['goal', 'worlds'], target: 9, value: (state) => state.stats?.worldsVisited || 0,
  },
  {
    id: 'federation', title: 'Fédération des géants', text: 'Rallier trois mondes à la Maison.',
    icon: ['goal', 'allies'], target: 3, value: alliedWorlds,
  },
  {
    id: 'conquest', title: 'Le siècle de la carapace', text: 'Vaincre trois mondes hostiles.',
    icon: ['quest', 'victory'], target: 3, value: defeatedWorlds,
  },
  {
    id: 'wonders', title: 'Trois merveilles elder', text: 'Bâtir la Citadelle, le Sanctuaire et la Porte des grands courants.',
    icon: ['goal', 'monuments'], target: 3,
    value: (state) => WONDER_IDS.filter((id) => countBuildings(state, id) > 0).length,
  },
  {
    id: 'hundred', title: 'Cent voix sur le dos', text: 'Loger cent habitants sur la carapace.',
    icon: ['goal', 'population'], target: 100, value: (state) => Math.floor(state.population || 0),
  },
  {
    id: 'builder', title: 'Vingt bâtiments debout', text: 'Compter vingt bâtiments sur la carapace.',
    icon: ['building', 'home'], target: 20, value: (state) => countBuildings(state),
  },
  {
    id: 'faithful', title: 'Un monde fidèle', text: 'Porter la relation avec un monde approché à 60.',
    icon: ['world', 'turtle'], target: 60, value: bestRelation,
  },
  {
    id: 'archipelago', title: 'La voix de l’archipel', text: 'Recevoir six récompenses d’objectifs d’archipel.',
    icon: ['goal', 'worlds'], target: 6, value: (state) => (state.claimedSideQuests || []).length,
  },
  {
    id: 'memory', title: 'Mémoire du monde', text: 'Révéler quarante entrées du codex.',
    icon: ['goal', 'worlds'], target: 40, value: (state) => buildCodex(state).unlocked,
  },
  {
    id: 'grandTour', title: 'Le Grand Tour', text: 'Mener la tortue dans les six eaux et revenir à la Mer d’Écume.',
    icon: ['goal', 'worlds'], target: 1, value: (state) => state.voyage?.tours || 0,
  },
  {
    id: 'goldenSeam', title: 'La couture d’or', text: 'Voir trois fissures de la carapace se refermer.',
    icon: ['goal', 'elder'], target: 3, value: (state) => state.scars?.mended || 0,
  },
  {
    id: 'ending', title: 'Une fin écrite', text: 'Achever la campagne et lire la fin de votre histoire.',
    icon: ['quest', 'victory'], target: 1, value: (state) => (state.campaign?.celebrated ? 1 : 0),
  },
];

export const ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map((achievement) => achievement.id));

export function achievementValue(achievement, state) {
  try {
    return Math.max(0, Math.floor(Number(achievement.value(state)) || 0));
  } catch {
    return 0;
  }
}

// Ajoute les succès nouvellement atteints à l'état et renvoie leur liste pour
// que l'appelant puisse les annoncer. Sans effet sur un succès déjà acquis.
export function evaluateAchievements(state) {
  if (!state || typeof state !== 'object') return [];
  if (!Array.isArray(state.achievements)) state.achievements = [];
  const unlocked = [];
  for (const achievement of ACHIEVEMENTS) {
    if (state.achievements.includes(achievement.id)) continue;
    if (achievementValue(achievement, state) >= achievement.target) {
      state.achievements.push(achievement.id);
      unlocked.push(achievement);
    }
  }
  return unlocked;
}
