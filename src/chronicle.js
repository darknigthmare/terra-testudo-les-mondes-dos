import { ACHIEVEMENTS } from './achievements.js';
import { BUILDINGS, QUESTS, RESOURCE_META, TIERS } from './data.js';
import { determineEnding, endingById } from './endings.js';

const WONDER_IDS = ['citadel', 'grandSanctuary', 'worldGate'];
const RESERVE_IDS = ['wood', 'food', 'pearls'];

function amount(value) {
  return Math.max(0, Math.floor(Number(value) || 0));
}

function formatNumber(value) {
  return amount(value).toLocaleString('fr-FR');
}

function plural(value, singular, pluralForm = `${singular}s`) {
  const count = amount(value);
  return `${formatNumber(count)} ${count > 1 ? pluralForm : singular}`;
}

function list(values) {
  const items = values.filter(Boolean);
  if (items.length < 2) return items[0] || '';
  return `${items.slice(0, -1).join(', ')} et ${items.at(-1)}`;
}

function sample(values, max = 4) {
  const items = values.filter(Boolean);
  if (items.length <= max) return list(items);
  const rest = items.length - max;
  return `${list(items.slice(0, max))} et ${rest} autre${rest > 1 ? 's' : ''}`;
}

function safe(value) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .replace(/[\\`*_\[\]<>]/g, '\\$&')
    .trim();
}

function slug(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'monde';
}

function formatPlaytime(seconds) {
  const total = amount(seconds);
  if (total <= 0) return '';
  const hours = Math.floor(total / 3600);
  const minutes = Math.round((total % 3600) / 60);
  if (hours <= 0) return `${Math.max(1, minutes)} min`;
  return minutes > 0 ? `${formatNumber(hours)} h ${String(minutes).padStart(2, '0')}` : `${formatNumber(hours)} h`;
}

function countBuildings(state, buildingId) {
  return (state.tiles || []).filter((tile) => tile.building?.id === buildingId).length;
}

function isGoalDone(goal, state) {
  if (!goal || typeof goal.value !== 'function' || !Number.isFinite(goal.target)) return false;
  try {
    return Number(goal.value(state)) >= goal.target;
  } catch {
    return false;
  }
}

export function buildChronicle(state, legacyGoals = []) {
  if (!state || typeof state !== 'object') {
    throw new TypeError('Un état de partie est requis pour écrire une chronique.');
  }

  const city = safe(state.cityName) || 'la Maison';
  const turtle = safe(state.turtleName) || 'la tortue';
  const tier = TIERS[state.tier] || TIERS[0];
  const stats = state.stats || {};
  const day = Math.max(1, amount(state.day));
  const population = amount(state.population);
  const prosperity = amount(state.prosperity);
  const harmony = Math.min(100, amount(state.harmony));
  const satiety = Math.min(100, amount(state.satiety));
  const difficulty = safe(state.difficultyData?.label) || 'Voyage';
  const playtime = formatPlaytime(state.totalSeconds);
  const ending = endingById(state.campaign?.ending) || determineEnding(state);

  const completedQuests = QUESTS.filter((quest) => (state.completedQuests || []).includes(quest.id));
  const visited = (state.worldNodes || []).filter((node) => node.visited);
  const allies = (state.worldNodes || []).filter((node) => !node.defeated && node.relation >= 25);
  const defeated = (state.worldNodes || []).filter((node) => node.defeated);
  const wonders = WONDER_IDS
    .map((id) => ({ id, name: BUILDINGS[id]?.name }))
    .filter(({ id }) => countBuildings(state, id) > 0);

  const goals = Array.isArray(legacyGoals) ? legacyGoals : [];
  const goalsDone = goals.filter((goal) => isGoalDone(goal, state));
  const goalsLeft = goals.filter((goal) => !isGoalDone(goal, state));

  const reserves = list(RESERVE_IDS.map((id) => (
    `${formatNumber(state.resources?.[id])} ${RESOURCE_META[id].name.toLowerCase()}`
  )));

  const expeditions = amount(stats.expeditionsCompleted);
  const raidsWon = amount(stats.raidsWon);
  const raidsLost = amount(stats.raidsLost);
  const enemies = amount(stats.enemiesDefeated);
  const trades = amount(stats.trades);
  const buildingsPlaced = amount(stats.buildingsPlaced);
  const buildingsLost = amount(stats.buildingsLost);

  const populationLine = population > 0
    ? `${plural(population, 'habitant')} ${population > 1 ? 'vivent' : 'vit'} désormais sur sa carapace`
    : 'La carapace attend encore ses premiers habitants';
  const routeLine = expeditions > 0
    ? `${plural(expeditions, 'expédition')} ${expeditions > 1 ? 'ont' : 'a'} quitté la carapace`
    : 'Aucune expédition n’a encore quitté la carapace';
  const visitedLine = visited.length > 0
    ? `Les équipages ont croisé ${sample(visited.map((node) => safe(node.name)))}.`
    : 'Aucun monde n’a encore été approché.';
  const allyLine = allies.length > 0
    ? `${plural(allies.length, 'monde')} de l’archipel ${allies.length > 1 ? 'sont alliés' : 'est allié'} à la Maison.`
    : 'Aucun peuple n’est encore allié à la Maison.';
  const defeatedLine = defeated.length > 0
    ? `${sample(defeated.map((node) => safe(node.name)))} ${defeated.length > 1 ? 'ont été vaincus' : 'a été vaincu'}.`
    : 'Aucun peuple n’a été vaincu.';
  const metWorlds = (state.worldNodes || []).filter((node) => !node.defeated && (node.visited || node.explored));
  const faithful = metWorlds.reduce((best, node) => (!best || node.relation > best.relation ? node : best), null);
  const relation = faithful ? Math.round(Number(faithful.relation) || 0) : 0;
  const faithfulLine = faithful
    ? `Le monde le plus fidèle reste ${safe(faithful.name)} (relation ${relation >= 0 ? '+' : ''}${relation}).`
    : 'Aucun monde n’a encore montré de fidélité.';

  let raidLine = 'La carapace n’a pas encore connu de raid.';
  if (raidsWon && raidsLost) {
    raidLine = `La carapace a repoussé ${plural(raidsWon, 'raid')} et la tortue a plongé ${formatNumber(raidsLost)} fois.`;
  } else if (raidsWon) {
    raidLine = `La carapace a repoussé ${plural(raidsWon, 'raid')}, sans plongée.`;
  } else if (raidsLost) {
    raidLine = `La tortue a plongé ${formatNumber(raidsLost)} fois, mais la cité a chaque fois survécu.`;
  }

  const enemyLine = enemies > 0
    ? `${plural(enemies, 'ennemi')} ${enemies > 1 ? 'ont été vaincus' : 'a été vaincu'} sous les traits de la cité.`
    : 'Aucun ennemi n’est encore tombé sous les traits de la cité.';
  const tradeLine = trades > 0
    ? `Les marchés ont conclu ${plural(trades, 'échange')}.`
    : 'Les marchés attendent encore leur premier échange.';
  const silenceLine = {
    end: 'Le Long Silence a été achevé sous les Fosses ; l’archipel s’en souvient.',
    lull: 'Le Long Silence s’est endormi au fond des eaux.',
    release: 'Le Long Silence a été laissé partir vers le Grand Tour.',
  }[state.silence] || 'Le Long Silence n’a pas encore montré son ombre.';

  const buildingLine = buildingsPlaced > 0
    ? `${plural(buildingsPlaced, 'bâtiment')} ${buildingsPlaced > 1 ? 'ont été posés' : 'a été posé'} sur la carapace${buildingsLost > 0 ? `, et ${formatNumber(buildingsLost)} ont été perdus` : ''}.`
    : 'Aucun bâtiment n’a encore été posé.';
  const wonderLine = wonders.length > 0
    ? `${wonders.length > 1 ? 'Les merveilles elder se dressent' : 'La merveille elder se dresse'} : ${list(wonders.map((wonder) => safe(wonder.name)))}.`
    : 'Les merveilles elder restent à bâtir.';

  const questProgress = completedQuests.length >= QUESTS.length
    ? 'Tous les gestes fondateurs ont été accomplis'
    : completedQuests.length === 1
      ? 'Un des 15 gestes fondateurs a été accompli'
      : `${formatNumber(completedQuests.length)} des 15 gestes fondateurs ont été accomplis`;
  const questLine = completedQuests.length > 0
    ? `${questProgress}, jusqu’à « ${safe(completedQuests.at(-1).title)} ».`
    : 'Aucun geste fondateur n’a encore été accompli.';

  const legacyLine = goalsDone.length > 0
    ? `${goalsDone.length > 1 ? 'Les héritages déjà gravés sont' : 'L’héritage déjà gravé est'} ${list(goalsDone.map((goal) => safe(goal.title)))}.`
    : 'Aucun héritage n’est encore gravé.';
  const legacyLeftLine = goals.length === 0
    ? 'Les héritages du mode libre restent à consigner.'
    : goalsLeft.length > 0
      ? `Le mode libre laisse encore à écrire : ${sample(goalsLeft.map((goal) => safe(goal.title)), 3)}.`
      : 'Tous les héritages du mode libre sont accomplis.';

  const unlockedAchievements = ACHIEVEMENTS.filter((achievement) => (state.achievements || []).includes(achievement.id));
  const successLine = unlockedAchievements.length === 0
    ? `Aucun des ${ACHIEVEMENTS.length} succès n’est encore gravé.`
    : unlockedAchievements.length >= ACHIEVEMENTS.length
      ? `Les ${ACHIEVEMENTS.length} succès du voyage sont gravés.`
      : `${formatNumber(unlockedAchievements.length)} des ${ACHIEVEMENTS.length} succès du voyage sont gravés : ${sample(unlockedAchievements.map((achievement) => safe(achievement.title)), 4)}.`;

  const content = [
    `# Chronique de ${city}`,
    '',
    `*Campagne accomplie au jour ${formatNumber(day)}, en difficulté ${difficulty}${playtime ? `, après ${playtime} de jeu` : ''}.*`,
    '',
    '## L’origine',
    `${city} est née sur un tortillon de sept cases, avec une maison pour tout horizon. Ce que la carapace portait alors tenait en quelques gestes : nourrir, loger, veiller.`,
    '',
    '## Le monde',
    `${turtle} a atteint la forme ${safe(tier.name)}. ${populationLine}. La prospérité de la Maison s’élève à ${formatNumber(prosperity)}, et ${reserves} composent ses réserves. L’harmonie se tient à ${formatNumber(harmony)} % et la satiété à ${formatNumber(satiety)} %.`,
    '',
    '## Les routes',
    `${routeLine}. ${visitedLine}`,
    `${allyLine} ${defeatedLine}`,
    faithfulLine,
    '',
    '## Les épreuves',
    raidLine,
    enemyLine,
    tradeLine,
    silenceLine,
    '',
    '## Les bâtisseurs',
    buildingLine,
    wonderLine,
    questLine,
    '',
    '## Les héritages',
    legacyLine,
    legacyLeftLine,
    '',
    '## Les succès',
    successLine,
    '',
    '## La fin choisie',
    `${safe(ending.title)}. ${ending.epilogue}`,
    '',
    `> « ${ending.proverb} »`,
    '',
    '## Ce qui demeure',
    `La campagne s’achève ici, mais ${city} continue de vivre sur le dos de la tortue ${turtle}. Les routes ouvertes, les peuples rencontrés et les gestes accomplis restent dans la mémoire du monde.`,
    '',
    '> « Tu n’as pas bâti une ville sur un monstre. Tu as appris à un rêve à porter des gens. »',
    '',
    `*Chronique de ${city}, portée par ${turtle}.*`,
    '',
  ].join('\n');

  return {
    filename: `chronique-${slug(state.cityName)}-jour-${day}.md`,
    content,
  };
}
