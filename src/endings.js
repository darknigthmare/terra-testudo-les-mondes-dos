// Les trois issues de campagne de la bible. Le calcul reste pur : il ne lit que
// l'état de la partie (relations, combats, monuments) et ne modifie rien. La fin
// retenue est celle qui a le plus de poids ; à égalité, l'ordre de ENDINGS
// tranche, la fédération passant avant la conquête et le sanctuaire.
export const ENDINGS = [
  {
    id: 'federation',
    title: 'La Fédération des géants',
    lead: 'Votre tortue n’a pas seulement grandi : elle a appris à écouter. Les routes ouvertes entre les peuples tiennent désormais sans elle, portées par des échanges et des serments.',
    epilogue: 'Les géants de l’archipel parlent de votre Maison comme d’une parente lointaine : celle qui a préféré les routes aux remparts. Vos ports accueillent des chants de baleines, vos marchés des perles de crabe, et la mer a cessé d’être une frontière.',
    proverb: 'On ne mesure pas un monde à sa voile, mais à ce qu’il porte.',
  },
  {
    id: 'conquest',
    title: 'Le Siècle de la carapace',
    lead: 'Votre tortue porte une cité que l’on craint avant de l’approcher. Chaque raid repoussé, chaque monde vaincu a tracé les limites d’un royaume qui ne demande plus la permission des courants.',
    epilogue: 'Les Fosses se souviennent de votre nom. Les Sans-Port évitent vos passes, les Clans paient le passage et les ruines portent encore la marque de vos canons. La paix, ici, ressemble à une trêve que personne n’ose rompre.',
    proverb: 'Que ton dos se souvienne de ce que tu as laissé couler.',
  },
  {
    id: 'sanctuary',
    title: 'Le Rêve sur son dos',
    lead: 'Votre tortue est devenue un lieu de pèlerinage autant qu’une cité. Entre les temples, les sources et les monuments, la carapace porte désormais la mémoire de tout un archipel.',
    epilogue: 'On vient de loin pour toucher une écaille et entendre la Mer respirer. Les archives d’Onze-Plumes citent votre Maison, la Chorale y reconnaît une mémoire qui marche, et les routes qui mènent à vous portent un nom plus ancien que la guerre.',
    proverb: 'Les courants se souviennent.',
  },
];

const WONDER_IDS = ['citadel', 'grandSanctuary', 'worldGate'];
const SANCTUARY_IDS = ['temple', 'worldRoot', 'grandSanctuary', 'worldGate'];

function countBuildings(state, buildingId) {
  return (state?.tiles || []).filter((tile) => tile.building?.id === buildingId).length;
}

export function endingScores(state) {
  const nodes = Array.isArray(state?.worldNodes) ? state.worldNodes : [];
  const stats = state?.stats || {};
  const allies = nodes.filter((node) => !node.defeated && node.relation >= 25).length;
  const defeated = nodes.filter((node) => node.defeated).length;
  const wonders = WONDER_IDS.filter((id) => countBuildings(state, id) > 0).length;
  const sanctuaries = SANCTUARY_IDS.reduce((sum, id) => sum + countBuildings(state, id), 0);
  const harmony = Number(state?.harmony) || 0;

  return {
    federation: allies * 3 + Math.floor((Number(stats.trades) || 0) / 3) + (harmony >= 75 ? 2 : 0),
    conquest: defeated * 4 + (Number(stats.raidsWon) || 0) + Math.floor((Number(stats.enemiesDefeated) || 0) / 8),
    sanctuary: wonders * 3 + sanctuaries + (harmony >= 85 ? 2 : 0),
  };
}

export function determineEnding(state) {
  const scores = endingScores(state);
  let best = ENDINGS[0];
  for (const ending of ENDINGS) {
    if (scores[ending.id] > scores[best.id]) best = ending;
  }
  return { ...best, scores };
}

export function endingById(id) {
  return ENDINGS.find((ending) => ending.id === id) || null;
}
